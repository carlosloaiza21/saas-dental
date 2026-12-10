import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasuraAdmin } from "@/lib/hasura-admin";

// Crea la clínica del usuario recién registrado y lo hace "owner".
// Va en el servidor porque necesita el ADMIN SECRET de Hasura:
// el usuario todavía no tiene clínica, así que con su propio token no podría escribir nada.

type Body = {
  clinicName: string;
  phone?: string;
  address?: string;
  asDoctor?: { firstName: string; lastName: string; professionalLicence?: string };
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No has iniciado sesión" }, { status: 401 });
  }

  const body = (await request.json()) as Body;
  const clinicName = body.clinicName?.trim();
  if (!clinicName) {
    return NextResponse.json({ error: "El nombre de la clínica es obligatorio" }, { status: 400 });
  }

  try {
    // ¿Ya pertenece a una clínica? (evita crear dos por doble clic)
    const existing = await hasuraAdmin<{ clinic_members: { id: string }[] }>(
      `query ($userId: uuid!) {
        clinic_members(where: { user_id: { _eq: $userId } }, limit: 1) { id }
      }`,
      { userId: user.id },
    );
    if (existing.clinic_members.length > 0) {
      return NextResponse.json({ ok: true, alreadyMember: true });
    }

    // Inserción anidada: clínica + miembro (owner) + doctor opcional, en UNA sola transacción.
    const doctors = body.asDoctor
      ? {
          data: [
            {
              user_id: user.id,
              created_by: user.id,
              first_name: body.asDoctor.firstName.trim(),
              last_name: body.asDoctor.lastName.trim(),
              professional_licence: body.asDoctor.professionalLicence?.trim() || null,
              email: user.email,
            },
          ],
        }
      : undefined;

    const result = await hasuraAdmin<{ insert_clinics_one: { id: string } }>(
      `mutation ($clinic: clinics_insert_input!) {
        insert_clinics_one(object: $clinic) { id }
      }`,
      {
        clinic: {
          name: clinicName,
          phone: body.phone?.trim() || null,
          address: body.address?.trim() || null,
          email: user.email,
          created_by: user.id,
          clinic_members: { data: [{ user_id: user.id, role: "owner", email: user.email?.toLowerCase() }] },
          ...(doctors ? { doctors } : {}),
        },
      },
    );

    return NextResponse.json({ ok: true, clinicId: result.insert_clinics_one.id });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
