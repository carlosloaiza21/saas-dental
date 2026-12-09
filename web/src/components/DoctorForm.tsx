"use client";

import { useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import { CREATE_DOCTOR, UPDATE_DOCTOR } from "@/lib/graphql";
import { friendlyError, normalizePhone } from "@/lib/format";
import type { Doctor } from "@/lib/types";
import { Button, ErrorBox, Field, Input, Modal } from "./ui";

const EMPTY = { first_name: "", last_name: "", professional_licence: "", phone: "", email: "" };

export function DoctorForm({
  open,
  doctor,
  onClose,
}: {
  open: boolean;
  doctor: Doctor | null;
  onClose: () => void;
}) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const opts = { refetchQueries: ["Doctors"], awaitRefetchQueries: true };
  const [createDoctor, { loading: c }] = useMutation(CREATE_DOCTOR, opts);
  const [updateDoctor, { loading: u }] = useMutation(UPDATE_DOCTOR, opts);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm(
      doctor
        ? {
            first_name: doctor.first_name,
            last_name: doctor.last_name,
            professional_licence: doctor.professional_licence ?? "",
            phone: doctor.phone ?? "",
            email: doctor.email ?? "",
          }
        : EMPTY,
    );
  }, [open, doctor]);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const values = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      professional_licence: form.professional_licence.trim() || null,
      phone: normalizePhone(form.phone),
      email: form.email.trim() || null,
    };
    try {
      if (doctor) await updateDoctor({ variables: { id: doctor.id, set: values } });
      else await createDoctor({ variables: { object: values } });
      onClose();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  async function toggleActive() {
    if (!doctor) return;
    try {
      await updateDoctor({ variables: { id: doctor.id, set: { is_active: !doctor.is_active } } });
      onClose();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  return (
    <Modal open={open} title={doctor ? "Editar doctor" : "Nuevo doctor"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre *">
            <Input required value={form.first_name} onChange={set("first_name")} />
          </Field>
          <Field label="Apellidos *">
            <Input required value={form.last_name} onChange={set("last_name")} />
          </Field>
        </div>
        <Field label="Cédula profesional">
          <Input value={form.professional_licence} onChange={set("professional_licence")} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Teléfono">
            <Input value={form.phone} onChange={set("phone")} />
          </Field>
          <Field label="Correo">
            <Input type="email" value={form.email} onChange={set("email")} />
          </Field>
        </div>

        <ErrorBox message={error} />

        <div className="flex items-center justify-between pt-1">
          {doctor ? (
            <Button type="button" variant={doctor.is_active ? "danger" : "secondary"} onClick={toggleActive}>
              {doctor.is_active ? "Desactivar" : "Reactivar"}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={c || u}>
              {c || u ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
