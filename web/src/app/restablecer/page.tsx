"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button, ErrorBox, Field, Input } from "@/components/ui";

// Aquí llega el enlace del correo "olvidé mi contraseña" (/restablecer?code=...).
// El cliente de Supabase canjea ese code por una sesión temporal al cargar la página;
// con esa sesión ya podemos llamar updateUser({ password }).
export default function RestablecerPage() {
  const { supabase, session, loading } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) return setError("Las contraseñas no coinciden.");

    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(
        error.message.includes("different from the old")
          ? "La contraseña nueva debe ser distinta a la anterior."
          : error.message,
      );
      setBusy(false);
      return;
    }
    window.location.href = "/agenda";
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-2xl text-white">
            🦷
          </div>
          <h1 className="text-xl font-semibold">Contraseña nueva</h1>
        </div>

        {loading ? (
          <p className="text-center text-sm text-slate-400">Cargando…</p>
        ) : !session ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <ErrorBox message="El enlace no es válido o ya venció. Pide uno nuevo." />
            <a href="/login" className="text-sm font-medium text-teal-700 hover:underline">
              Ir a iniciar sesión
            </a>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">{session.user.email}</p>
            <Field label="Contraseña nueva">
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Repite la contraseña">
              <Input
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
            <ErrorBox message={error} />
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Guardando…" : "Guardar y entrar"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
