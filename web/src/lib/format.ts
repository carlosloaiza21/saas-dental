import type { AppointmentStatus } from "./types";

export function fullName(p: { name?: string; first_name?: string; last_name: string }) {
  return `${p.name ?? p.first_name ?? ""} ${p.last_name}`.trim();
}

// La edad no se guarda: se calcula desde birth_date (regla: no guardes lo derivable).
export function ageFrom(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const b = new Date(`${birthDate}T00:00:00`);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

// WhatsApp pide formato internacional: +52 + 10 dígitos.
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10) return `+52${digits}`;
  return `+${digits}`;
}

export function whatsappLink(phone: string | null) {
  if (!phone) return null;
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: "Agendada",
  confirmed: "Confirmada",
  arrived: "Llegó",
  completed: "Atendida",
  cancelled: "Cancelada",
  no_show: "No asistió",
};

export const STATUS_BADGE: Record<AppointmentStatus, string> = {
  scheduled: "bg-slate-100 text-slate-700",
  confirmed: "bg-blue-100 text-blue-700",
  arrived: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-rose-100 text-rose-700",
  no_show: "bg-zinc-200 text-zinc-600",
};

// Un color por doctor (por su posición en la lista).
const DOCTOR_COLORS = ["#2563eb", "#059669", "#d97706", "#7c3aed", "#db2777", "#0891b2", "#65a30d", "#dc2626"];
export function doctorColor(index: number) {
  return DOCTOR_COLORS[index % DOCTOR_COLORS.length];
}

// Fechas: inputs de <input type="date"> y <input type="time"> en hora local
export function toDateInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function toTimeInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Traduce los errores de Postgres/Hasura a algo que entienda la recepcionista.
export function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("appointments_no_overlap") || msg.includes("exclusion constraint")) {
    return "Ese doctor ya tiene una cita que se empalma con ese horario.";
  }
  if (msg.includes("permission has failed") || msg.includes("not found in type")) {
    return "No tienes permiso para hacer esto con tu rol.";
  }
  if (msg.includes("check constraint")) {
    return "La hora de fin debe ser después de la hora de inicio.";
  }
  if (msg.includes("JWT") || msg.includes("jwt")) {
    return "Tu sesión expiró. Vuelve a iniciar sesión.";
  }
  return msg;
}
