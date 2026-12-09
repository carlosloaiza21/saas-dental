"use client";

import { useEffect, useState } from "react";
import { useLazyQuery, useMutation } from "@apollo/client";
import { CREATE_PATIENT, SEARCH_PATIENTS } from "@/lib/graphql";
import { friendlyError, fullName, normalizePhone } from "@/lib/format";
import type { PatientSummary } from "@/lib/types";
import { Button, ErrorBox, Input } from "./ui";

// Buscador de pacientes para la cita, con alta rápida si no existe.
export function PatientPicker({
  value,
  onChange,
}: {
  value: PatientSummary | null;
  onChange: (p: PatientSummary | null) => void;
}) {
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [newPatient, setNewPatient] = useState({ name: "", last_name: "", phone: "" });
  const [error, setError] = useState<string | null>(null);

  const [search, { data, loading }] = useLazyQuery<{ patients: PatientSummary[] }>(SEARCH_PATIENTS, {
    fetchPolicy: "network-only",
  });
  const [createPatient, { loading: saving }] = useMutation<{ insert_patients_one: PatientSummary }>(CREATE_PATIENT);

  // Busca 300 ms después de que dejas de escribir (debounce)
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => {
      search({ variables: { q: `%${q.trim()}%`, active: [true], limit: 8 } });
    }, 300);
    return () => clearTimeout(t);
  }, [q, search]);

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm">
        <div>
          <div className="font-medium text-teal-900">{fullName(value)}</div>
          {value.phone && <div className="text-xs text-teal-700">{value.phone}</div>}
        </div>
        <button type="button" onClick={() => onChange(null)} className="text-xs text-teal-700 hover:underline">
          Cambiar
        </button>
      </div>
    );
  }

  if (creating) {
    return (
      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Nombre *" value={newPatient.name} onChange={(e) => setNewPatient({ ...newPatient, name: e.target.value })} />
          <Input placeholder="Apellido *" value={newPatient.last_name} onChange={(e) => setNewPatient({ ...newPatient, last_name: e.target.value })} />
        </div>
        <Input placeholder="WhatsApp (10 dígitos)" value={newPatient.phone} onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })} />
        <ErrorBox message={error} />
        <div className="flex gap-2">
          <Button
            type="button"
            disabled={saving || !newPatient.name.trim() || !newPatient.last_name.trim()}
            onClick={async () => {
              setError(null);
              try {
                const { data } = await createPatient({
                  variables: {
                    object: {
                      name: newPatient.name.trim(),
                      last_name: newPatient.last_name.trim(),
                      phone: normalizePhone(newPatient.phone),
                    },
                  },
                });
                if (data) onChange(data.insert_patients_one);
                setCreating(false);
              } catch (err) {
                setError(friendlyError(err));
              }
            }}
          >
            Guardar paciente
          </Button>
          <Button type="button" variant="ghost" onClick={() => setCreating(false)}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  const results = q.trim().length >= 2 ? data?.patients ?? [] : [];

  return (
    <div className="space-y-1">
      <Input placeholder="Buscar por nombre, apellido o teléfono…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      {q.trim().length >= 2 && (
        <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
          {loading && <div className="px-3 py-2 text-xs text-slate-400">Buscando…</div>}
          {!loading && results.length === 0 && <div className="px-3 py-2 text-xs text-slate-400">Sin resultados</div>}
          {results.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => onChange(p)}
              className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
            >
              <span>{fullName(p)}</span>
              <span className="text-xs text-slate-400">{p.phone}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          const [name = "", ...rest] = q.trim().split(" ");
          setNewPatient({ name, last_name: rest.join(" "), phone: "" });
          setCreating(true);
        }}
        className="text-xs font-medium text-teal-700 hover:underline"
      >
        + Paciente nuevo
      </button>
    </div>
  );
}
