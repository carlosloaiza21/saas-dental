"use client";

import { useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import { CREATE_PATIENT, UPDATE_PATIENT } from "@/lib/graphql";
import { friendlyError, normalizePhone } from "@/lib/format";
import type { Patient } from "@/lib/types";
import { Button, ErrorBox, Field, Input, Modal } from "./ui";

const EMPTY = {
  name: "",
  last_name: "",
  birth_date: "",
  phone: "",
  email: "",
  address: "",
  emergency_contact_name: "",
  emergency_contact_number: "",
};

export function PatientForm({
  open,
  patient,
  onClose,
}: {
  open: boolean;
  patient: Patient | null; // null = nuevo
  onClose: () => void;
}) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const opts = { refetchQueries: ["SearchPatients"], awaitRefetchQueries: true };
  const [createPatient, { loading: c }] = useMutation(CREATE_PATIENT, opts);
  const [updatePatient, { loading: u }] = useMutation(UPDATE_PATIENT, opts);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm(
      patient
        ? {
            name: patient.name,
            last_name: patient.last_name,
            birth_date: patient.birth_date ?? "",
            phone: patient.phone ?? "",
            email: patient.email ?? "",
            address: patient.address ?? "",
            emergency_contact_name: patient.emergency_contact_name ?? "",
            emergency_contact_number: patient.emergency_contact_number ?? "",
          }
        : EMPTY,
    );
  }, [open, patient]);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // Los campos vacíos se guardan como NULL, no como texto vacío
    const values = {
      name: form.name.trim(),
      last_name: form.last_name.trim(),
      birth_date: form.birth_date || null,
      phone: normalizePhone(form.phone),
      email: form.email.trim() || null,
      address: form.address.trim() || null,
      emergency_contact_name: form.emergency_contact_name.trim() || null,
      emergency_contact_number: normalizePhone(form.emergency_contact_number),
    };
    try {
      if (patient) await updatePatient({ variables: { id: patient.id, set: values } });
      else await createPatient({ variables: { object: values } });
      onClose();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  async function toggleActive() {
    if (!patient) return;
    const msg = patient.is_active
      ? "¿Desactivar este paciente? No se borra: su expediente se conserva y lo puedes reactivar."
      : "¿Reactivar este paciente?";
    if (!window.confirm(msg)) return;
    try {
      await updatePatient({ variables: { id: patient.id, set: { is_active: !patient.is_active } } });
      onClose();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  return (
    <Modal open={open} title={patient ? "Editar paciente" : "Nuevo paciente"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre *">
            <Input required value={form.name} onChange={set("name")} />
          </Field>
          <Field label="Apellidos *">
            <Input required value={form.last_name} onChange={set("last_name")} />
          </Field>
          <Field label="Fecha de nacimiento">
            <Input type="date" value={form.birth_date} onChange={set("birth_date")} />
          </Field>
          <Field label="WhatsApp / teléfono">
            <Input value={form.phone} onChange={set("phone")} placeholder="999 123 4567" />
          </Field>
        </div>
        <Field label="Correo">
          <Input type="email" value={form.email} onChange={set("email")} />
        </Field>
        <Field label="Dirección">
          <Input value={form.address} onChange={set("address")} />
        </Field>
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
          <Field label="Contacto de emergencia / tutor">
            <Input value={form.emergency_contact_name} onChange={set("emergency_contact_name")} />
          </Field>
          <Field label="Teléfono del contacto">
            <Input value={form.emergency_contact_number} onChange={set("emergency_contact_number")} />
          </Field>
        </div>

        <ErrorBox message={error} />

        <div className="flex items-center justify-between pt-1">
          {patient ? (
            <Button type="button" variant={patient.is_active ? "danger" : "secondary"} onClick={toggleActive}>
              {patient.is_active ? "Desactivar" : "Reactivar"}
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
