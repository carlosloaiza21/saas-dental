// Tipos que reflejan las tablas (escritos a mano para aprender;
// más adelante se pueden generar solos con GraphQL Codegen).

export type AppointmentStatus =
  | "scheduled"
  | "confirmed"
  | "arrived"
  | "completed"
  | "cancelled"
  | "no_show";

export type Doctor = {
  id: string;
  user_id: string | null;
  clinic_id: string;
  first_name: string;
  last_name: string;
  professional_licence: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;
};

export type Patient = {
  id: string;
  name: string;
  last_name: string;
  birth_date: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  emergency_contact_name: string | null;
  emergency_contact_number: string | null;
  is_active: boolean;
};

export type PatientSummary = Pick<Patient, "id" | "name" | "last_name" | "phone">;

export type Appointment = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  reason: string | null;
  notes: string | null;
  // Solo llega para owner y doctor (recepción no tiene permiso sobre la columna)
  clinical_notes?: string | null;
  doctor_id: string;
  patient_id: string;
  patient: PatientSummary;
};

export type MemberRole = "owner" | "doctor" | "receptionist";

export type ClinicMember = {
  id: string;
  user_id: string;
  email: string | null;
  role: MemberRole;
  created_at: string;
};

export type Invitation = {
  id: string;
  email: string;
  role: Exclude<MemberRole, "owner">;
  token: string;
  expires_at: string;
  doctor: Pick<Doctor, "id" | "first_name" | "last_name"> | null;
};
