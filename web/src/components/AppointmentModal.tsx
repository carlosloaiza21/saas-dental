"use client";

import { useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import { CREATE_APPOINTMENT, UPDATE_APPOINTMENT } from "@/lib/graphql";
import {
  STATUS_LABELS,
  friendlyError,
  fullName,
  whatsappLink,
} from "@/lib/format";
import type { Appointment, AppointmentStatus, Doctor, PatientSummary } from "@/lib/types";
import type { Role } from "@/lib/claims";
import { fromZoneInputs, toZoneInputs } from "@/lib/time";
import { PatientPicker } from "./PatientPicker";
import { Button, ErrorBox, Field, Input, Modal, Select, Textarea } from "./ui";

const DURATIONS = [15, 30, 45, 60, 90, 120];

export type AppointmentDraft =
  | { mode: "new"; start: Date; end: Date; doctorId?: string }
  | { mode: "edit"; appointment: Appointment };

export function AppointmentModal({
  draft,
  doctors,
  role,
  myDoctorId,
  timeZone,
  onClose,
}: {
  draft: AppointmentDraft | null;
  doctors: Doctor[];
  role: Role | undefined;
  myDoctorId: string | undefined;
  // Fecha y hora del formulario se leen y escriben en la zona de la clínica
  timeZone: string;
  onClose: () => void;
}) {
  const [patient, setPatient] = useState<PatientSummary | null>(null);
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(30);
  const [status, setStatus] = useState<AppointmentStatus>("scheduled");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refetch = { refetchQueries: ["Agenda"], awaitRefetchQueries: true };
  const [createAppointment, { loading: creating }] = useMutation(CREATE_APPOINTMENT, refetch);
  const [updateAppointment, { loading: updating }] = useMutation(UPDATE_APPOINTMENT, refetch);
  const saving = creating || updating;

  // Llenar el formulario cada vez que se abre
  useEffect(() => {
    if (!draft) return;
    setError(null);
    const activeDoctors = doctors.filter((d) => d.is_active);
    if (draft.mode === "new") {
      setPatient(null);
      setDoctorId(draft.doctorId ?? (role === "doctor" ? myDoctorId : activeDoctors[0]?.id) ?? "");
      const local = toZoneInputs(draft.start, timeZone);
      setDate(local.date);
      setTime(local.time);
      const mins = Math.round((draft.end.getTime() - draft.start.getTime()) / 60000);
      setDuration(DURATIONS.includes(mins) ? mins : 30);
      setStatus("scheduled");
      setReason("");
      setNotes("");
      setClinicalNotes("");
    } else {
      const a = draft.appointment;
      const start = new Date(a.starts_at);
      const end = new Date(a.ends_at);
      setPatient(a.patient);
      setDoctorId(a.doctor_id);
      const local = toZoneInputs(start, timeZone);
      setDate(local.date);
      setTime(local.time);
      setDuration(Math.round((end.getTime() - start.getTime()) / 60000));
      setStatus(a.status);
      setReason(a.reason ?? "");
      setNotes(a.notes ?? "");
      setClinicalNotes(a.clinical_notes ?? "");
    }
  }, [draft, doctors, role, myDoctorId, timeZone]);

  if (!draft) return null;
  const isEdit = draft.mode === "edit";
  const appointmentId = draft.mode === "edit" ? draft.appointment.id : null;
  // Recepción no ve ni manda clinical_notes (Hasura se lo prohíbe)
  const seesClinical = role === "owner" || role === "doctor";
  // Un doctor puede ver citas de otros doctores, pero no modificarlas
  const readOnly = role === "doctor" && isEdit && draft.appointment.doctor_id !== myDoctorId;

  async function save(nextStatus?: AppointmentStatus) {
    setError(null);
    if (!patient) return setError("Elige un paciente.");
    if (!doctorId) return setError("Elige un doctor.");

    // date + time en hora de la clínica → instante exacto (timestamptz)
    const start = fromZoneInputs(date, time, timeZone);
    const end = new Date(start.getTime() + duration * 60000);

    const fields = {
      doctor_id: doctorId,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      status: nextStatus ?? status,
      reason: reason.trim() || null,
      notes: notes.trim() || null,
      ...(seesClinical ? { clinical_notes: clinicalNotes.trim() || null } : {}),
    };

    try {
      if (appointmentId) {
        await updateAppointment({ variables: { id: appointmentId, set: fields } });
      } else {
        // clinic_id y created_by NO se mandan: Hasura los pone desde el token (column presets)
        await createAppointment({ variables: { object: { ...fields, patient_id: patient.id } } });
      }
      onClose();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const wa = whatsappLink(patient?.phone ?? null);
  const doctorOptions = doctors.filter(
    (d) => (d.is_active || d.id === doctorId) && (role !== "doctor" || readOnly || d.id === myDoctorId),
  );

  return (
    <Modal open title={isEdit ? "Cita" : "Nueva cita"} onClose={onClose}>
      {readOnly && (
        <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Es una cita de otro doctor: puedes verla, pero solo él, recepción o el dueño pueden cambiarla.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-4"
      >
        <fieldset disabled={readOnly} className="space-y-4">
        <Field label="Paciente" asDiv>
          {isEdit && patient ? (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <div>
                <div className="font-medium">{fullName(patient)}</div>
                {patient.phone && <div className="text-xs text-slate-500">{patient.phone}</div>}
              </div>
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="text-xs font-medium text-emerald-700 hover:underline">
                  WhatsApp ↗
                </a>
              )}
            </div>
          ) : (
            <PatientPicker value={patient} onChange={setPatient} />
          )}
        </Field>

        <Field label="Doctor">
          <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} required>
            {doctorOptions.length === 0 && <option value="">Primero agrega un doctor</option>}
            {doctorOptions.map((d) => (
              <option key={d.id} value={d.id}>
                {fullName(d)}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Fecha">
            <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Hora">
            <Input type="time" required step={300} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
          <Field label="Duración">
            <Select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {[...new Set([...DURATIONS, duration])].sort((a, b) => a - b).map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {isEdit && (
          <Field label="Estado">
            <Select value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus)}>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <Field label="Motivo">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Limpieza, revisión, dolor…" />
        </Field>
        <Field label="Notas administrativas (las ve todo el equipo)">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Trae su radiografía…" />
        </Field>

        {seesClinical && (
          <Field label="Notas clínicas (solo doctores)">
            <Textarea
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Diagnóstico, tratamiento realizado, indicaciones…"
            />
          </Field>
        )}
        </fieldset>

        <ErrorBox message={error} />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className={`flex flex-wrap gap-2 ${readOnly ? "hidden" : ""}`}>
            {isEdit && status !== "confirmed" && status !== "completed" && (
              <Button type="button" variant="secondary" disabled={saving} onClick={() => save("confirmed")}>
                Confirmar
              </Button>
            )}
            {isEdit && status !== "cancelled" && (
              <Button type="button" variant="danger" disabled={saving} onClick={() => save("cancelled")}>
                Cancelar cita
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cerrar
            </Button>
            {!readOnly && (
              <Button type="submit" disabled={saving}>
                {saving ? "Guardando…" : "Guardar"}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
