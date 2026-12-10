"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
// Permite que FullCalendar use zonas con nombre ("America/Merida") y no solo la del navegador
import luxonPlugin from "@fullcalendar/luxon3";
import esLocale from "@fullcalendar/core/locales/es";
import type { DatesSetArg, EventClickArg, EventDropArg, EventInput } from "@fullcalendar/core";
import type { DateClickArg, EventResizeDoneArg } from "@fullcalendar/interaction";
import { AGENDA, DOCTORS, MY_CLINIC, UPDATE_APPOINTMENT } from "@/lib/graphql";
import { atHour, browserTimeZone, nextHalfHour, zoneShortName } from "@/lib/time";
import { STATUS_LABELS, doctorColor, friendlyError, fullName } from "@/lib/format";
import type { Appointment, Doctor } from "@/lib/types";
import { AppointmentModal, type AppointmentDraft } from "@/components/AppointmentModal";
import { useAuth } from "@/components/AuthProvider";
import { Button, ErrorBox, PageHeader, Select } from "@/components/ui";

const STATUS_CLASS: Record<string, string> = {
  cancelled: "cita-cancelada",
  no_show: "cita-no-asistio",
  completed: "cita-atendida",
};

export default function AgendaPage() {
  const { claims } = useAuth();
  const role = claims?.role;
  // Rango visible del calendario: solo pedimos a Hasura las citas de ese rango
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [draft, setDraft] = useState<AppointmentDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: doctorsData } = useQuery<{ doctors: Doctor[] }>(DOCTORS);
  // Zona horaria de la clínica (Ajustes). Mientras carga, la del navegador.
  const { data: clinicData } = useQuery<{ clinics: { timezone: string }[] }>(MY_CLINIC);
  const timeZone = clinicData?.clinics[0]?.timezone ?? browserTimeZone();
  const differentZone = !!clinicData && timeZone !== browserTimeZone();
  const { data, loading } = useQuery<{ appointments: Appointment[] }>(AGENDA, {
    variables: range ? { ...range, withClinical: role !== "receptionist" } : undefined,
    skip: !range,
  });
  const [updateAppointment] = useMutation(UPDATE_APPOINTMENT, { refetchQueries: ["Agenda"] });

  const doctors = useMemo(() => doctorsData?.doctors ?? [], [doctorsData]);
  // El perfil de doctor ligado a este usuario (se liga al aceptar la invitación)
  const myDoctorId = doctors.find((d) => d.user_id === claims?.userId)?.id;
  // Un doctor solo puede crear/mover sus propias citas (Hasura lo hace cumplir; aquí solo es la UI)
  const canEditDoctor = (doctorId: string) => role !== "doctor" || doctorId === myDoctorId;
  const canCreate = role !== "doctor" || !!myDoctorId;

  const colorByDoctor = useMemo(
    () => Object.fromEntries(doctors.map((d, i) => [d.id, doctorColor(i)])),
    [doctors],
  );

  // Convertimos las filas de la BD al formato que entiende FullCalendar
  const events: EventInput[] = useMemo(
    () =>
      (data?.appointments ?? [])
        .filter((a) => doctorFilter === "all" || a.doctor_id === doctorFilter)
        .map((a) => ({
          id: a.id,
          title: `${fullName(a.patient)}${a.reason ? ` · ${a.reason}` : ""}`,
          start: a.starts_at,
          end: a.ends_at,
          backgroundColor: colorByDoctor[a.doctor_id] ?? "#64748b",
          borderColor: colorByDoctor[a.doctor_id] ?? "#64748b",
          classNames: STATUS_CLASS[a.status] ? [STATUS_CLASS[a.status]] : [],
          // Arrastrar solo citas "vivas" y que este usuario puede editar
          editable: !["cancelled", "no_show", "completed"].includes(a.status) && canEditDoctor(a.doctor_id),
          extendedProps: { appointment: a },
        })),
    [data, doctorFilter, colorByDoctor, role, myDoctorId],
  );

  // Arrastrar o estirar una cita = cambiar horario
  async function move(info: EventDropArg | EventResizeDoneArg) {
    setError(null);
    try {
      await updateAppointment({
        variables: {
          id: info.event.id,
          // startStr trae el offset de la zona de la clínica → instante exacto
          set: {
            starts_at: new Date(info.event.startStr).toISOString(),
            ends_at: new Date(info.event.endStr).toISOString(),
          },
        },
      });
    } catch (err) {
      info.revert(); // regresa la cita a donde estaba
      setError(friendlyError(err));
    }
  }

  const activeDoctors = doctors.filter((d) => d.is_active);
  // El doctor siempre agenda para sí mismo
  const defaultDoctor = role === "doctor" ? myDoctorId : doctorFilter !== "all" ? doctorFilter : undefined;

  return (
    <div>
      <PageHeader title="Agenda">
        <Select value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)} className="w-auto">
          <option value="all">Todos los doctores</option>
          {activeDoctors.map((d) => (
            <option key={d.id} value={d.id}>
              {fullName(d)}
            </option>
          ))}
        </Select>
        <Button
          disabled={!canCreate}
          onClick={() => {
            const start = nextHalfHour(timeZone);
            setDraft({ mode: "new", start, end: new Date(start.getTime() + 30 * 60000), doctorId: defaultDoctor });
          }}
        >
          + Nueva cita
        </Button>
      </PageHeader>

      {doctors.length > 0 && activeDoctors.length === 0 && (
        <ErrorBox message="No hay doctores activos. Agrega o activa uno en la sección Doctores." />
      )}
      {doctorsData && doctors.length === 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Aún no hay doctores. Ve a <b>Doctores</b> y agrega al menos uno para poder agendar.
        </div>
      )}
      {role === "doctor" && !myDoctorId && doctorsData && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Tu usuario no está ligado a un perfil de doctor, así que solo puedes ver la agenda. Pide al dueño del
          consultorio que te invite de nuevo eligiendo tu perfil.
        </div>
      )}
      <ErrorBox message={error} />

      {/* Leyenda de colores por doctor y de estados */}
      <div className="mb-3 mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        {activeDoctors.map((d) => (
          <span key={d.id} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorByDoctor[d.id] }} />
            {fullName(d)}
          </span>
        ))}
        {differentZone && (
          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
            Horario de {zoneShortName(timeZone)} (tu equipo está en otra zona)
          </span>
        )}
        <span className="ml-auto">{loading ? "Actualizando…" : `Tachadas: ${STATUS_LABELS.cancelled} / ${STATUS_LABELS.no_show}`}</span>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <FullCalendar
          plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin, luxonPlugin]}
          timeZone={timeZone}
          locale={esLocale}
          initialView="timeGridWeek"
          headerToolbar={{ left: "prev,next today", center: "title", right: "timeGridDay,timeGridWeek,dayGridMonth" }}
          allDaySlot={false}
          slotMinTime="07:00:00"
          slotMaxTime="21:00:00"
          slotDuration="00:15:00"
          slotLabelInterval="01:00"
          nowIndicator
          height="auto"
          expandRows
          selectable={canCreate}
          selectMirror
          editable
          eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
          events={events}
          datesSet={(arg: DatesSetArg) => {
            const next = { from: new Date(arg.startStr).toISOString(), to: new Date(arg.endStr).toISOString() };
            setRange((prev) => (prev?.from === next.from && prev?.to === next.to ? prev : next));
          }}
          select={(arg) => {
            setDraft({ mode: "new", start: new Date(arg.startStr), end: new Date(arg.endStr), doctorId: defaultDoctor });
            arg.view.calendar.unselect();
          }}
          dateClick={(arg: DateClickArg) => {
            // En vista de mes: clic en un día = cita a las 9:00
            if (arg.view.type !== "dayGridMonth" || !canCreate) return;
            const start = atHour(arg.dateStr, 9, timeZone);
            setDraft({ mode: "new", start, end: new Date(start.getTime() + 30 * 60000), doctorId: defaultDoctor });
          }}
          eventClick={(arg: EventClickArg) => {
            setDraft({ mode: "edit", appointment: arg.event.extendedProps.appointment as Appointment });
          }}
          eventDrop={move}
          eventResize={move}
        />
      </div>

      <AppointmentModal
        draft={draft}
        doctors={doctors}
        role={role}
        myDoctorId={myDoctorId}
        timeZone={timeZone}
        onClose={() => setDraft(null)}
      />
    </div>
  );
}
