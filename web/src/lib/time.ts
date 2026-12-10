import { DateTime } from "luxon";

// La agenda trabaja en la ZONA HORARIA DE LA CLÍNICA (clinics.timezone), no en la de
// la computadora: así una cita a las 10:00 en Mérida se ve a las 10:00 aunque la
// recepcionista tenga mal configurado su equipo o el dueño la revise desde otro estado.
// En la base todo se guarda como instante exacto (timestamptz, en UTC).

export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Instante → { date: "2026-12-10", time: "09:30" } tal como se ve en la zona de la clínica */
export function toZoneInputs(instant: Date | string, timeZone: string) {
  const dt = (typeof instant === "string" ? DateTime.fromISO(instant) : DateTime.fromJSDate(instant)).setZone(
    timeZone,
  );
  return { date: dt.toFormat("yyyy-MM-dd"), time: dt.toFormat("HH:mm") };
}

/** Fecha y hora escritas en el formulario (hora de la clínica) → instante exacto */
export function fromZoneInputs(date: string, time: string, timeZone: string): Date {
  return DateTime.fromISO(`${date}T${time}`, { zone: timeZone }).toJSDate();
}

/** La siguiente media hora "redonda" en la zona de la clínica (para "+ Nueva cita") */
export function nextHalfHour(timeZone: string): Date {
  const now = DateTime.now().setZone(timeZone);
  const base = now.startOf("hour");
  return (now.minute < 30 ? base.plus({ minutes: 30 }) : base.plus({ hours: 1 })).toJSDate();
}

/** "2026-12-10" + 9 → ese día a las 9:00 en la zona de la clínica */
export function atHour(dateStr: string, hour: number, timeZone: string): Date {
  return DateTime.fromISO(dateStr.slice(0, 10), { zone: timeZone }).set({ hour }).toJSDate();
}

/** Nombre corto para mostrar, p. ej. "America/Merida" → "Merida" */
export function zoneShortName(timeZone: string) {
  return timeZone.split("/").pop()!.replace(/_/g, " ");
}
