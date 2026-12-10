"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button, ErrorBox, Field, Input } from "@/components/ui";

export default function LoginPage() {
  const { supabase } = useAuth();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A dónde volver después de entrar (p. ej. la página de una invitación)
  const [next, setNext] = useState<string | null>(null);

  // ?mode=signup&email=...&next=/invitacion/... (vienen del enlace de invitación)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("mode") === "signup") setMode("signup");
    if (q.get("email")) setEmail(q.get("email")!);
    const n = q.get("next");
    if (n && n.startsWith("/") && !n.startsWith("//")) setNext(n);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);

    if (mode === "forgot") {
      // Supabase manda un correo con un enlace a /restablecer (debe estar en
      // Authentication > URL Configuration > Redirect URLs)
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/restablecer`,
      });
      if (error) {
        setError(error.message);
      } else {
        // Mismo mensaje exista o no la cuenta: no revelamos qué correos están registrados
        setInfo("Si hay una cuenta con ese correo, te llegará un enlace para crear una contraseña nueva.");
        setMode("login");
      }
    } else if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message === "Invalid login credentials" ? "Correo o contraseña incorrectos." : error.message);
      } else {
        window.location.href = next ?? "/agenda";
      }
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else if (!data.session) {
        // Supabase tiene activada la confirmación por correo
        setInfo("Te mandamos un correo para confirmar tu cuenta. Después inicia sesión.");
        setMode("login");
      } else {
        window.location.href = next ?? "/onboarding";
      }
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-2xl text-white">
            🦷
          </div>
          <h1 className="text-xl font-semibold">Agenda dental</h1>
          <p className="text-sm text-slate-500">
            {
              {
                login: "Inicia sesión en tu consultorio",
                signup: "Crea tu cuenta",
                forgot: "Te mandamos un enlace para crear una contraseña nueva",
              }[mode]
            }
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <Field label="Correo">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
          {mode !== "forgot" && (
            <Field label="Contraseña">
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </Field>
          )}
          {mode === "login" && (
            <div className="-mt-2 text-right">
              <button
                type="button"
                className="text-xs text-teal-700 hover:underline"
                onClick={() => {
                  setMode("forgot");
                  setError(null);
                  setInfo(null);
                }}
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          )}
          <ErrorBox message={error} />
          {info && <div className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800">{info}</div>}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Un momento…" : { login: "Entrar", signup: "Crear cuenta", forgot: "Enviar enlace" }[mode]}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500">
          {mode === "login" ? "¿No tienes cuenta? " : mode === "signup" ? "¿Ya tienes cuenta? " : ""}
          <button
            className="font-medium text-teal-700 hover:underline"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError(null);
            }}
          >
            {mode === "login" ? "Regístrate" : mode === "signup" ? "Inicia sesión" : "← Volver a iniciar sesión"}
          </button>
        </p>
      </div>
    </main>
  );
}
