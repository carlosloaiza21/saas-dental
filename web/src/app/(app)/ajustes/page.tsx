"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { CLINIC_SETTINGS, MY_CLINIC, UPDATE_CLINIC } from "@/lib/graphql";
import { useAuth } from "@/components/AuthProvider";
import { Button, ErrorBox, Field, Input, PageHeader, Select } from "@/components/ui";

type Clinic = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  email: string | null;
  timezone: string;
};

// Zonas horarias más comunes; si la clínica tiene otra, también aparece en la lista.
const TIMEZONES: { value: string; label: string }[] = [
  { value: "America/Merida", label: "México — Mérida / Yucatán" },
  { value: "America/Mexico_City", label: "México — Centro (CDMX, Guadalajara, Monterrey)" },
  { value: "America/Cancun", label: "México — Quintana Roo (Cancún)" },
  { value: "America/Chihuahua", label: "México — Chihuahua" },
  { value: "America/Mazatlan", label: "México — Pacífico (Sinaloa, Nayarit, BCS)" },
  { value: "America/Hermosillo", label: "México — Sonora" },
  { value: "America/Tijuana", label: "México — Baja California (Tijuana)" },
  { value: "America/Guatemala", label: "Guatemala / Centroamérica" },
  { value: "America/Bogota", label: "Colombia / Perú / Ecuador" },
  { value: "America/Santiago", label: "Chile" },
  { value: "America/Argentina/Buenos_Aires", label: "Argentina" },
  { value: "Europe/Madrid", label: "España" },
];

export default function AjustesPage() {
  const { claims } = useAuth();
  // La UI deshabilita los campos, pero quien lo impide es Hasura: solo owner puede hacer update en clinics
  const canEdit = claims?.role === "owner";

  const { data, loading, error } = useQuery<{ clinics: Clinic[] }>(CLINIC_SETTINGS);
  const [updateClinic, { loading: saving }] = useMutation(UPDATE_CLINIC, {
    refetchQueries: [CLINIC_SETTINGS, MY_CLINIC],
    awaitRefetchQueries: true,
  });
  const clinic = data?.clinics[0];

  const [form, setForm] = useState({ name: "", phone: "", address: "", email: "", timezone: "" });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!clinic) return;
    setForm({
      name: clinic.name,
      phone: clinic.phone ?? "",
      address: clinic.address ?? "",
      email: clinic.email ?? "",
      timezone: clinic.timezone,
    });
  }, [clinic]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clinic) return;
    setSaveError(null);
    try {
      await updateClinic({
        variables: {
          id: clinic.id,
          set: {
            name: form.name.trim(),
            phone: form.phone.trim() || null,
            address: form.address.trim() || null,
            email: form.email.trim() || null,
            timezone: form.timezone,
          },
        },
      });
      setSaved(true);
    } catch (err) {
      setSaveError((err as Error).message);
    }
  }

  const tzOptions =
    form.timezone && !TIMEZONES.some((t) => t.value === form.timezone)
      ? [{ value: form.timezone, label: form.timezone }, ...TIMEZONES]
      : TIMEZONES;

  return (
    <div className="max-w-xl">
      <PageHeader title="Ajustes del consultorio" />
      <ErrorBox message={error?.message ?? null} />

      {loading && !clinic ? (
        <p className="text-sm text-slate-400">Cargando…</p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          {!canEdit && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Solo el dueño del consultorio puede cambiar estos datos.
            </p>
          )}
          <fieldset disabled={!canEdit} className="space-y-4">
            <Field label="Nombre del consultorio *">
              <Input required value={form.name} onChange={set("name")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Teléfono">
                <Input value={form.phone} onChange={set("phone")} />
              </Field>
              <Field label="Correo">
                <Input type="email" value={form.email} onChange={set("email")} />
              </Field>
            </div>
            <Field label="Dirección">
              <Input value={form.address} onChange={set("address")} />
            </Field>
            <Field label="Zona horaria">
              <Select value={form.timezone} onChange={set("timezone")}>
                {tzOptions.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </Field>
            <p className="-mt-2 text-xs text-slate-400">
              Por ahora la agenda usa la hora de cada computadora; pronto usará esta zona para que todos vean
              la misma hora.
            </p>
          </fieldset>

          <ErrorBox message={saveError} />
          {canEdit && (
            <div className="flex items-center justify-end gap-3">
              {saved && <span className="text-sm text-teal-700">Guardado ✓</span>}
              <Button type="submit" disabled={saving || !clinic}>
                {saving ? "Guardando…" : "Guardar cambios"}
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
