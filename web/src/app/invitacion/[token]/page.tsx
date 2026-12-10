"use client";

import { use, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ROLE_LABELS } from "@/lib/claims";
import { Button, ErrorBox } from "@/components/ui";

type Info = {
  clinicName: string;
  email: string;
  role: "doctor" | "receptionist";
  status: "pending" | "accepted" | "revoked" | "expired";
};

const STATUS_TEXT: Record<Exclude<Info["status"], "pending">, string> = {
  accepted: "Esta invitación ya fue usada.",
  revoked: "Esta invitación fue cancelada por el consultorio.",
  expired: "Esta invitación ya venció. Pide al consultorio que te mande una nueva.",
};

// Página pública (el middleware la deja pasar sin sesión):
// muestra a qué clínica te invitaron y te lleva a registrarte/entrar con el correo correcto.
export default function InvitacionPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { supabase, session, loading, refresh } = useAuth();
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${token}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "No se pudo cargar la invitación");
        setInfo(json);
      })
      .catch((e) => setError((e as Error).message));
  }, [token]);

  async function accept() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo aceptar la invitación");

      // Token nuevo: el hook ahora encuentra la clínica y el rol
      const claims = await refresh();
      if (!claims?.clinicId) throw new Error("Te uniste, pero el token no trae la clínica. Cierra sesión y vuelve a entrar.");
      window.location.href = "/agenda";
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const here = `/invitacion/${token}`;
  const loginHref = (mode: "login" | "signup") =>
    `/login?mode=${mode}&next=${encodeURIComponent(here)}${info ? `&email=${encodeURIComponent(info.email)}` : ""}`;
  const userEmail = session?.user.email?.toLowerCase();

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-2xl text-white">
          🦷
        </div>

        {!info && !error && <p className="text-sm text-slate-400">Cargando…</p>}

        {info && (
          <>
            <div>
              <h1 className="text-lg font-semibold">Te invitaron a {info.clinicName}</h1>
              <p className="text-sm text-slate-500">
                como <b>{ROLE_LABELS[info.role]}</b> · {info.email}
              </p>
            </div>

            {info.status !== "pending" ? (
              <ErrorBox message={STATUS_TEXT[info.status]} />
            ) : loading ? null : !session ? (
              <div className="space-y-2">
                <Button className="w-full" onClick={() => (window.location.href = loginHref("signup"))}>
                  Crear mi cuenta
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => (window.location.href = loginHref("login"))}
                >
                  Ya tengo cuenta
                </Button>
              </div>
            ) : userEmail !== info.email ? (
              <div className="space-y-3">
                <ErrorBox
                  message={`Iniciaste sesión como ${userEmail}, pero la invitación es para ${info.email}.`}
                />
                <Button variant="secondary" className="w-full" onClick={async () => {
                    await supabase.auth.signOut();
                    window.location.reload();
                  }}
                >
                  Cerrar sesión y entrar con el otro correo
                </Button>
              </div>
            ) : (
              <Button className="w-full" disabled={busy} onClick={accept}>
                {busy ? "Uniéndome…" : `Unirme a ${info.clinicName}`}
              </Button>
            )}
          </>
        )}

        <ErrorBox message={error} />
      </div>
    </main>
  );
}
