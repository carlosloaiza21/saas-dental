// Lee los "claims" de Hasura que nuestro hook de Supabase mete en el token.
// Ojo: esto es solo para la UI (saber a dónde redirigir, qué botones mostrar).
// La seguridad real la hace Hasura validando la firma del token.

export type Role = "owner" | "doctor" | "receptionist" | "pending";

export type Claims = {
  role: Role;
  userId: string;
  clinicId?: string;
};

export function readClaims(accessToken: string | undefined | null): Claims | null {
  if (!accessToken) return null;
  try {
    const base64 = accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    const c = payload["https://hasura.io/jwt/claims"];
    if (!c) return null;
    return {
      role: c["x-hasura-default-role"] as Role,
      userId: c["x-hasura-user-id"],
      clinicId: c["x-hasura-clinic-id"],
    };
  } catch {
    return null;
  }
}

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Dueño",
  doctor: "Doctor",
  receptionist: "Recepción",
  pending: "Sin clínica",
};
