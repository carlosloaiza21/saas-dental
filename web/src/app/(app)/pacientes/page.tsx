"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@apollo/client";
import { SEARCH_PATIENTS } from "@/lib/graphql";
import { ageFrom, fullName, whatsappLink } from "@/lib/format";
import type { Patient } from "@/lib/types";
import { PatientForm } from "@/components/PatientForm";
import { Button, ErrorBox, Input, PageHeader } from "@/components/ui";

export default function PacientesPage() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, loading, error } = useQuery<{ patients: Patient[] }>(SEARCH_PATIENTS, {
    variables: {
      q: `%${debounced}%`,
      active: showInactive ? [true, false] : [true],
      limit: 100,
    },
  });
  const patients = data?.patients ?? [];

  return (
    <div>
      <PageHeader title="Pacientes">
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          + Nuevo paciente
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          placeholder="Buscar por nombre, apellido, teléfono o correo…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="max-w-md"
        />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Mostrar inactivos
        </label>
      </div>

      <ErrorBox message={error?.message ?? null} />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Paciente</th>
              <th className="px-4 py-3 font-medium">Edad</th>
              <th className="px-4 py-3 font-medium">Teléfono</th>
              <th className="px-4 py-3 font-medium">Correo</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => {
              const age = ageFrom(p.birth_date);
              const wa = whatsappLink(p.phone);
              return (
                <tr
                  key={p.id}
                  onClick={() => {
                    setEditing(p);
                    setFormOpen(true);
                  }}
                  className={`cursor-pointer border-b border-slate-50 hover:bg-slate-50 ${p.is_active ? "" : "text-slate-400"}`}
                >
                  <td className="px-4 py-3 font-medium">
                    {fullName(p)}
                    {!p.is_active && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs">inactivo</span>}
                  </td>
                  <td className="px-4 py-3">{age !== null ? `${age} años` : "—"}</td>
                  <td className="px-4 py-3">{p.phone ?? "—"}</td>
                  <td className="px-4 py-3">{p.email ?? "—"}</td>
                  <td className="px-4 py-3 text-right">
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        WhatsApp ↗
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
            {!loading && patients.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                  {debounced ? "Sin resultados." : "Aún no hay pacientes."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <PatientForm open={formOpen} patient={editing} onClose={() => setFormOpen(false)} />
    </div>
  );
}
