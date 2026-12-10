import { gql } from "@apollo/client";

// ---------- Clínica ----------
export const MY_CLINIC = gql`
  query MyClinic {
    clinics {
      id
      name
      timezone
    }
  }
`;

export const CLINIC_SETTINGS = gql`
  query ClinicSettings {
    clinics {
      id
      name
      phone
      address
      email
      timezone
    }
  }
`;

// Solo el owner tiene permiso de update en clinics (lo hace cumplir Hasura)
export const UPDATE_CLINIC = gql`
  mutation UpdateClinic($id: uuid!, $set: clinics_set_input!) {
    update_clinics_by_pk(pk_columns: { id: $id }, _set: $set) {
      id
      name
    }
  }
`;

// ---------- Doctores ----------
const DOCTOR_FIELDS = gql`
  fragment DoctorFields on doctors {
    id
    user_id
    clinic_id
    first_name
    last_name
    professional_licence
    phone
    email
    is_active
  }
`;

export const DOCTORS = gql`
  ${DOCTOR_FIELDS}
  query Doctors {
    doctors(order_by: [{ first_name: asc }, { last_name: asc }]) {
      ...DoctorFields
    }
  }
`;

export const CREATE_DOCTOR = gql`
  mutation CreateDoctor($object: doctors_insert_input!) {
    insert_doctors_one(object: $object) {
      id
    }
  }
`;

export const UPDATE_DOCTOR = gql`
  mutation UpdateDoctor($id: uuid!, $set: doctors_set_input!) {
    update_doctors_by_pk(pk_columns: { id: $id }, _set: $set) {
      id
    }
  }
`;

// ---------- Pacientes ----------
const PATIENT_FIELDS = gql`
  fragment PatientFields on patients {
    id
    name
    last_name
    birth_date
    address
    phone
    email
    emergency_contact_name
    emergency_contact_number
    is_active
  }
`;

// _ilike = "contiene", sin importar mayúsculas. El texto va como "%ana%".
export const SEARCH_PATIENTS = gql`
  ${PATIENT_FIELDS}
  query SearchPatients($q: String!, $active: [Boolean!]!, $limit: Int!) {
    patients(
      where: {
        _and: [
          { is_active: { _in: $active } }
          {
            _or: [
              { name: { _ilike: $q } }
              { last_name: { _ilike: $q } }
              { phone: { _ilike: $q } }
              { email: { _ilike: $q } }
            ]
          }
        ]
      }
      order_by: [{ last_name: asc }, { name: asc }]
      limit: $limit
    ) {
      ...PatientFields
    }
  }
`;

export const CREATE_PATIENT = gql`
  mutation CreatePatient($object: patients_insert_input!) {
    insert_patients_one(object: $object) {
      id
      name
      last_name
      phone
    }
  }
`;

export const UPDATE_PATIENT = gql`
  mutation UpdatePatient($id: uuid!, $set: patients_set_input!) {
    update_patients_by_pk(pk_columns: { id: $id }, _set: $set) {
      id
    }
  }
`;

// ---------- Citas ----------
// Trae las citas del rango visible en el calendario, con su paciente (relación).
export const AGENDA = gql`
  # $withClinical = false para recepción: en Hasura ese rol no tiene la columna
  # clinical_notes, y pedirla haría fallar toda la query.
  query Agenda($from: timestamptz!, $to: timestamptz!, $withClinical: Boolean!) {
    appointments(
      where: { starts_at: { _gte: $from, _lt: $to } }
      order_by: { starts_at: asc }
    ) {
      id
      starts_at
      ends_at
      status
      reason
      notes
      clinical_notes @include(if: $withClinical)
      doctor_id
      patient_id
      patient {
        id
        name
        last_name
        phone
      }
    }
  }
`;

export const CREATE_APPOINTMENT = gql`
  mutation CreateAppointment($object: appointments_insert_input!) {
    insert_appointments_one(object: $object) {
      id
    }
  }
`;

export const UPDATE_APPOINTMENT = gql`
  mutation UpdateAppointment($id: uuid!, $set: appointments_set_input!) {
    update_appointments_by_pk(pk_columns: { id: $id }, _set: $set) {
      id
    }
  }
`;

// ---------- Equipo e invitaciones (solo owner) ----------
export const TEAM = gql`
  query Team {
    clinic_members(order_by: { created_at: asc }) {
      id
      user_id
      email
      role
      created_at
    }
    clinic_invitations(
      where: { accepted_at: { _is_null: true }, revoked_at: { _is_null: true } }
      order_by: { created_at: desc }
    ) {
      id
      email
      role
      token
      expires_at
      doctor {
        id
        first_name
        last_name
      }
    }
    doctors(where: { user_id: { _is_null: true }, is_active: { _eq: true } }, order_by: { first_name: asc }) {
      id
      first_name
      last_name
    }
  }
`;

export const CREATE_INVITATION = gql`
  mutation CreateInvitation($object: clinic_invitations_insert_input!) {
    insert_clinic_invitations_one(object: $object) {
      id
      token
    }
  }
`;

export const REVOKE_INVITATION = gql`
  mutation RevokeInvitation($id: uuid!) {
    update_clinic_invitations_by_pk(pk_columns: { id: $id }, _set: { revoked_at: "now()" }) {
      id
    }
  }
`;

export const REMOVE_MEMBER = gql`
  mutation RemoveMember($id: uuid!) {
    delete_clinic_members_by_pk(id: $id) {
      id
    }
  }
`;
