"use client";

import { useState } from "react";
import { useQuery } from "@apollo/client";
import { DOCTORS } from "@/lib/graphql";
import { doctorColor, fullName } from "@/lib/format";
import type { Doctor } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { DoctorForm } from "@/components/DoctorForm";
import { Button, ErrorBox, PageHeader } from "@/components/ui";

export default function DoctoresPage() {
  const { claims } = useAuth();
  // La UI esconde los botones, pero quien realmente lo impide es Hasura:
  // solo el rol "owner" tiene permiso de insert/update en doctors.
  const canEdit = claims?.role === "owner";

  const { data, loading, error } = useQuery<{ doctors: Doctor[] }>(DOCTORS);
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const doctors = data?.doctors ?? [];

  return (
    <div>
      <PageHeader title="Doctores">
        {canEdit && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + Nuevo doctor
          </Button>
        )}
      </PageHeader>

      <ErrorBox message={error?.message ?? null} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {doctors.map((d, i) => (
          <button
            key={d.id}
            disabled={!canEdit}
            onClick={() => {
              setEditing(d);
              setFormOpen(true);
            }}
            className={`rounded-2xl border border-slate-200 bg-white p-4 text-left transition enabled:hover:border-teal-300 ${
              d.is_active ? "" : "opacity-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white"
                style={{ background: doctorColor(i) }}
              >
                {d.first_name[0]}
                {d.last_name[0]}
              </span>
              <div className="min-w-0">
                <div className="truncate font-medium">{fullName(d)}</div>
                <div className="text-xs text-slate-500">
                  {d.professional_licence ? `Cédula ${d.professional_licence}` : "Sin cédula registrada"}
                </div>
              </div>
            </div>
            <div className="mt-3 space-y-0.5 text-xs text-slate-500">
              {d.phone && <div>{d.phone}</div>}
              {d.email && <div className="truncate">{d.email}</div>}
              {!d.is_active && <div className="font-medium text-slate-600">Inactivo</div>}
            </div>
          </button>
        ))}
        {!loading && doctors.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400 sm:col-span-2 lg:col-span-3">
            Aún no hay doctores.
          </div>
        )}
      </div>

      <DoctorForm open={formOpen} doctor={editing} onClose={() => setFormOpen(false)} />
    </div>
  );
}
