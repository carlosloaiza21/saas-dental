import { NextResponse } from "next/server";
import { findInvitation } from "@/lib/invitations";

// Datos públicos de una invitación (para mostrar "Te invitaron a X como Y").
// Quien tiene el enlace ya conoce el token, así que no exponemos nada nuevo.
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    const inv = await findInvitation(token);
    if (!inv) {
      return NextResponse.json({ error: "La invitación no existe." }, { status: 404 });
    }
    return NextResponse.json({
      clinicName: inv.clinicName,
      email: inv.email,
      role: inv.role,
      status: inv.status,
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
