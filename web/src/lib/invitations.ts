import "server-only";
import { hasuraAdmin } from "@/lib/hasura-admin";

// Lógica de invitaciones que corre en el servidor con el ADMIN SECRET.
// El invitado todavía no pertenece a la clínica, así que con su propio token
// Hasura no le dejaría ver ni la invitación.

export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export type InvitationInfo = {
  id: string;
  clinicId: string;
  clinicName: string;
  email: string;
  role: "doctor" | "receptionist";
  doctorId: string | null;
  status: InvitationStatus;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function findInvitation(token: string): Promise<InvitationInfo | null> {
  if (!UUID_RE.test(token)) return null;

  const data = await hasuraAdmin<{
    clinic_invitations: {
      id: string;
      clinic_id: string;
      email: string;
      role: "doctor" | "receptionist";
      doctor_id: string | null;
      expires_at: string;
      accepted_at: string | null;
      revoked_at: string | null;
      clinic: { name: string };
    }[];
  }>(
    `query ($token: uuid!) {
      clinic_invitations(where: { token: { _eq: $token } }, limit: 1) {
        id clinic_id email role doctor_id expires_at accepted_at revoked_at
        clinic { name }
      }
    }`,
    { token },
  );

  const inv = data.clinic_invitations[0];
  if (!inv) return null;

  let status: InvitationStatus = "pending";
  if (inv.accepted_at) status = "accepted";
  else if (inv.revoked_at) status = "revoked";
  else if (new Date(inv.expires_at) < new Date()) status = "expired";

  return {
    id: inv.id,
    clinicId: inv.clinic_id,
    clinicName: inv.clinic.name,
    email: inv.email,
    role: inv.role,
    doctorId: inv.doctor_id,
    status,
  };
}

export const STATUS_MESSAGES: Record<Exclude<InvitationStatus, "pending">, string> = {
  accepted: "Esta invitación ya fue usada.",
  revoked: "Esta invitación fue cancelada por la clínica.",
  expired: "Esta invitación ya venció. Pide al consultorio que te mande una nueva.",
};
