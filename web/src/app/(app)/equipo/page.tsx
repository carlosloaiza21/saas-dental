"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { CREATE_INVITATION, REMOVE_MEMBER, REVOKE_INVITATION, TEAM } from "@/lib/graphql";
import { ROLE_LABELS } from "@/lib/claims";
import { fullName } from "@/lib/format";
import type { ClinicMember, Doctor, Invitation } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { Button, ErrorBox, Field, Input, Modal, PageHeader, Select } from "@/components/ui";

type TeamData = {
  clinic_members: ClinicMember[];
  clinic_invitations: Invitation[];
  doctors: Pick<Doctor, "id" | "first_name" | "last_name">[];
};

function inviteLink(token: string) {
  return `${window.location.origin}/invitacion/${token}`;
}

export default function EquipoPage() {
  const { claims } = useAuth();
  const isOwner = claims?.role === "owner";

  // Solo el owner tiene permisos sobre clinic_members e invitaciones en Hasura
  const { data, loading, error } = useQuery<TeamData>(TEAM, { skip: !isOwner });
  const [revoke] = useMutation(REVOKE_INVITATION, { refetchQueries: [TEAM] });
  const [remove] = useMutation(REMOVE_MEMBER, { refetchQueries: [TEAM] });
  const [formOpen, setFormOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!isOwner) {
    return (
      <div>
        <PageHeader title="Equipo" />
        <p className="text-sm text-slate-500">Solo el dueño del consultorio puede administrar el equipo.</p>
      </div>
    );
  }

  const members = data?.clinic_members ?? [];
  const invitations = data?.clinic_invitations ?? [];

  async function copy(token: string) {
    await navigator.clipboard.writeText(inviteLink(token));
    setCopied(token);
    setTimeout(() => setCopied(null), 2000);
  }

  async function run(fn: () => Promise<unknown>) {
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title="Equipo">
        <Button onClick={() => setFormOpen(true)}>+ Invitar</Button>
      </PageHeader>

      <ErrorBox message={error?.message ?? actionError} />

      <section className="mb-8">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Miembros</h2>
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">
                  {m.email ?? m.user_id}
                  {m.user_id === claims?.userId && <span className="ml-1 text-slate-400">(tú)</span>}
                </div>
                <div className="text-xs text-slate-500">{ROLE_LABELS[m.role]}</div>
              </div>
              {m.role !== "owner" && (
                <Button
                  variant="ghost"
                  className="text-rose-600"
                  onClick={() => {
                    if (confirm(`¿Quitar a ${m.email ?? "este usuario"} del consultorio? Ya no podrá entrar.`)) {
                      run(() => remove({ variables: { id: m.id } }));
                    }
                  }}
                >
                  Quitar
                </Button>
              )}
            </div>
          ))}
          {loading && members.length === 0 && <div className="px-4 py-3 text-sm text-slate-400">Cargando…</div>}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Invitaciones pendientes</h2>
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {invitations.map((inv) => {
            const expired = new Date(inv.expires_at) < new Date();
            return (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{inv.email}</div>
                  <div className="text-xs text-slate-500">
                    {ROLE_LABELS[inv.role]}
                    {inv.doctor && ` · ${fullName(inv.doctor)}`}
                    {" · "}
                    {expired ? (
                      <span className="text-rose-600">vencida</span>
                    ) : (
                      `vence el ${new Date(inv.expires_at).toLocaleDateString("es-MX")}`
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  {!expired && (
                    <Button variant="secondary" onClick={() => copy(inv.token)}>
                      {copied === inv.token ? "¡Copiado!" : "Copiar enlace"}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => run(() => revoke({ variables: { id: inv.id } }))}>
                    Cancelar
                  </Button>
                </div>
              </div>
            );
          })}
          {!loading && invitations.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-slate-400">No hay invitaciones pendientes.</div>
          )}
        </div>
      </section>

      <InviteForm
        open={formOpen}
        doctors={data?.doctors ?? []}
        onClose={() => setFormOpen(false)}
        onCreated={(token) => copy(token)}
      />
    </div>
  );
}

function InviteForm({
  open,
  doctors,
  onClose,
  onCreated,
}: {
  open: boolean;
  doctors: TeamData["doctors"];
  onClose: () => void;
  onCreated: (token: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"receptionist" | "doctor">("receptionist");
  const [doctorId, setDoctorId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [create, { loading }] = useMutation<{ insert_clinic_invitations_one: { token: string } }>(
    CREATE_INVITATION,
    { refetchQueries: [TEAM] },
  );

  function close() {
    setEmail("");
    setRole("receptionist");
    setDoctorId("");
    setError(null);
    setLink(null);
    onClose();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const { data } = await create({
        variables: {
          object: {
            email: email.trim().toLowerCase(),
            role,
            doctor_id: role === "doctor" ? doctorId : null,
          },
        },
      });
      const token = data!.insert_clinic_invitations_one.token;
      setLink(inviteLink(token));
      onCreated(token);
    } catch (err) {
      const msg = (err as Error).message;
      setError(
        msg.includes("clinic_invitations_one_pending")
          ? "Ya hay una invitación pendiente para ese correo."
          : msg,
      );
    }
  }

  return (
    <Modal open={open} title="Invitar al equipo" onClose={close}>
      {link ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            Listo. Copiamos el enlace; mándalo por WhatsApp o correo. La persona debe entrar con{" "}
            <b>{email.trim().toLowerCase()}</b>. Vence en 7 días.
          </p>
          <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <div className="flex justify-end">
            <Button onClick={close}>Hecho</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Correo *">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Rol">
            <Select value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
              <option value="receptionist">Recepción</option>
              <option value="doctor">Doctor</option>
            </Select>
          </Field>
          {role === "doctor" &&
            (doctors.length > 0 ? (
              <Field label="¿Qué doctor es? *">
                <Select required value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                  <option value="">Elige…</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {fullName(d)}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Primero da de alta al doctor en la sección Doctores; aquí solo aparecen los que aún no tienen usuario.
              </p>
            ))}
          <ErrorBox message={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || (role === "doctor" && !doctorId)}>
              {loading ? "Creando…" : "Crear invitación"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
