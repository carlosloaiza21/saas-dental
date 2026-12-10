import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasuraAdmin } from "@/lib/hasura-admin";
import { findInvitation, STATUS_MESSAGES } from "@/lib/invitations";

// Acepta una invitación: mete al usuario en clinic_members con el rol invitado.
// Requiere las dos cosas: el token del enlace Y haber iniciado sesión con el correo invitado.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: "No has iniciado sesión" }, { status: 401 });
  }

  const { token } = (await request.json()) as { token?: string };

  try {
    const inv = await findInvitation(token ?? "");
    if (!inv) {
      return NextResponse.json({ error: "La invitación no existe." }, { status: 404 });
    }
    if (inv.status !== "pending") {
      return NextResponse.json({ error: STATUS_MESSAGES[inv.status] }, { status: 409 });
    }
    if (inv.email !== user.email.toLowerCase()) {
      return NextResponse.json(
        { error: `Esta invitación es para ${inv.email}. Inicia sesión con ese correo.` },
        { status: 403 },
      );
    }

    // Por ahora un usuario pertenece a una sola clínica (el token solo lleva una).
    const existing = await hasuraAdmin<{ clinic_members: { clinic_id: string }[] }>(
      `query ($userId: uuid!) {
        clinic_members(where: { user_id: { _eq: $userId } }, limit: 1) { clinic_id }
      }`,
      { userId: user.id },
    );
    if (existing.clinic_members.length > 0) {
      const same = existing.clinic_members[0].clinic_id === inv.clinicId;
      return NextResponse.json(
        {
          error: same
            ? "Ya formas parte de esta clínica."
            : "Tu cuenta ya pertenece a otra clínica. Usa otro correo para unirte a esta.",
        },
        { status: 409 },
      );
    }

    // Todo en una sola petición = una sola transacción en Hasura:
    // alta del miembro + marcar invitación usada + ligar perfil de doctor.
    // El where de la invitación (accepted_at/revoked_at nulos) evita que dos clics la usen dos veces.
    const result = await hasuraAdmin<{
      update_clinic_invitations: { affected_rows: number };
    }>(
      `mutation ($invId: uuid!, $member: clinic_members_insert_input!, $userId: uuid!, $doctorId: uuid, $linkDoctor: Boolean!) {
        update_clinic_invitations(
          where: { id: { _eq: $invId }, accepted_at: { _is_null: true }, revoked_at: { _is_null: true } }
          _set: { accepted_at: "now()", accepted_by: $userId }
        ) { affected_rows }
        insert_clinic_members_one(object: $member) { id }
        update_doctors(
          where: { id: { _eq: $doctorId }, user_id: { _is_null: true } }
          _set: { user_id: $userId }
        ) @include(if: $linkDoctor) { affected_rows }
      }`,
      {
        invId: inv.id,
        userId: user.id,
        doctorId: inv.doctorId,
        linkDoctor: !!inv.doctorId,
        member: { clinic_id: inv.clinicId, user_id: user.id, role: inv.role, email: inv.email },
      },
    );

    if (result.update_clinic_invitations.affected_rows === 0) {
      // La revocaron justo entre la validación y este punto: deshacemos el alta.
      await hasuraAdmin(
        `mutation ($clinicId: uuid!, $userId: uuid!) {
          delete_clinic_members(where: { clinic_id: { _eq: $clinicId }, user_id: { _eq: $userId } }) { affected_rows }
        }`,
        { clinicId: inv.clinicId, userId: user.id },
      );
      return NextResponse.json({ error: STATUS_MESSAGES.accepted }, { status: 409 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
