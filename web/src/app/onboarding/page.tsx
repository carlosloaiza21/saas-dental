"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Button, ErrorBox, Field, Input } from "@/components/ui";

export default function OnboardingPage() {
  const router = useRouter();
  const { claims, loading, refresh, signOut, session } = useAuth();

  const [clinicName, setClinicName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [asDoctor, setAsDoctor] = useState(true);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [licence, setLicence] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Si ya tiene clínica, no tiene nada que hacer aquí
  useEffect(() => {
    if (!loading && claims?.clinicId) router.replace("/agenda");
  }, [loading, claims, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clinicName,
          phone,
          address,
          asDoctor: asDoctor ? { firstName, lastName, professionalLicence: licence } : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo crear la clínica");

      // Token nuevo: ahora el hook ya encuentra la clínica y el rol "owner"
      const newClaims = await refresh();
      if (!newClaims?.clinicId) {
        throw new Error(
          "La clínica se creó, pero el token no trae la clínica. ¿Activaste el hook en Supabase (Authentication > Hooks)?",
        );
      }
      window.location.href = "/agenda";
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={onSubmit} className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-lg font-semibold">Configura tu consultorio</h1>
          <p className="text-sm text-slate-500">Solo una vez. Después podrás agregar más doctores.</p>
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            ¿Trabajas en un consultorio que ya usa la agenda? No crees otro: pide al dueño que te invite y abre el
            enlace que te mande.
          </p>
        </div>

        <Field label="Nombre del consultorio *">
          <Input required value={clinicName} onChange={(e) => setClinicName(e.target.value)} placeholder="Dental Sonrisa" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Teléfono">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Dirección">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={asDoctor} onChange={(e) => setAsDoctor(e.target.checked)} />
          También atiendo pacientes (crear mi perfil de doctor)
        </label>

        {asDoctor && (
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
            <Field label="Nombre *">
              <Input required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </Field>
            <Field label="Apellido *">
              <Input required value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </Field>
            <Field label="Cédula profesional" className="col-span-2">
              <Input value={licence} onChange={(e) => setLicence(e.target.value)} />
            </Field>
          </div>
        )}

        <ErrorBox message={error} />
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Creando…" : "Crear consultorio"}
        </Button>
        <p className="text-center text-xs text-slate-400">
          {session?.user.email} ·{" "}
          <button type="button" onClick={signOut} className="underline">
            cerrar sesión
          </button>
        </p>
      </form>
    </main>
  );
}
