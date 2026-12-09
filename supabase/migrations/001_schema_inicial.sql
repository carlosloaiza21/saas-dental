-- =========================================================
-- SaaS Dental - Esquema inicial (MVP: agenda)
-- Correr en Supabase: SQL Editor > New query > pegar > Run
-- =========================================================

-- Orden de creación: primero las tablas "uno" (a las que otras apuntan),
-- después las tablas "muchos". No puedes apuntar a una tabla que aún no existe.
--   clinics  ->  doctors, patients  ->  appointments

-- Los usuarios (login) los maneja Supabase en auth.users,
-- por eso created_by y user_id apuntan ahí.


-- ---------- 1. CLINICS (el "uno" del multi-tenant) ----------
create table clinics (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users(id),          -- puede ir vacío (huevo o gallina)
  name        text not null,
  address     text,
  phone       text,
  email       text,
  timezone    text not null default 'America/Merida',
  is_active   boolean not null default true
);


-- ---------- 2. DOCTORS (muchos doctores por clínica) ----------
create table doctors (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid references auth.users(id),   -- vacío si el doctor no inicia sesión
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references auth.users(id),
  clinic_id             uuid not null references clinics(id),
  first_name            text not null,
  last_name             text not null,
  professional_licence  text,
  phone                 text,
  email                 text,
  is_active             boolean not null default true
);


-- ---------- 3. PATIENTS (muchos pacientes por clínica) ----------
create table patients (
  id                        uuid primary key default gen_random_uuid(),
  clinic_id                 uuid not null references clinics(id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  created_by                uuid references auth.users(id),
  name                      text not null,
  last_name                 text not null,
  birth_date                date,
  address                   text,
  phone                     text,          -- formato internacional: +529991234567
  email                     text,
  emergency_contact_name    text,
  emergency_contact_number  text,
  is_active                 boolean not null default true   -- soft delete: nunca se borra
);


-- ---------- 4. APPOINTMENTS (muchas citas por paciente y por doctor) ----------
create type appointment_status as enum
  ('scheduled', 'confirmed', 'arrived', 'completed', 'cancelled', 'no_show');

create table appointments (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users(id),
  clinic_id   uuid not null references clinics(id),
  patient_id  uuid not null references patients(id),
  doctor_id   uuid not null references doctors(id),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  status      appointment_status not null default 'scheduled',
  reason      text,
  notes       text,
  check (ends_at > starts_at)      -- una cita no puede terminar antes de empezar
);


-- ---------- Índices: aceleran las búsquedas más comunes ----------
-- "Dame la agenda del doctor X entre tal y tal fecha"
create index appointments_doctor_time_idx on appointments (doctor_id, starts_at);
-- "Dame las citas de la clínica X para hoy"
create index appointments_clinic_time_idx on appointments (clinic_id, starts_at);
-- "Busca paciente por apellido dentro de mi clínica"
create index patients_clinic_name_idx on patients (clinic_id, last_name);


-- =========================================================
-- DATOS DE PRUEBA (para que veas que funciona)
-- =========================================================
insert into clinics (id, name)
values ('11111111-1111-1111-1111-111111111111', 'Dental Sonrisa');

insert into doctors (id, clinic_id, first_name, last_name)
values ('22222222-2222-2222-2222-222222222222',
        '11111111-1111-1111-1111-111111111111', 'Laura', 'Pech');

insert into patients (id, clinic_id, name, last_name, phone)
values ('33333333-3333-3333-3333-333333333333',
        '11111111-1111-1111-1111-111111111111', 'Ana', 'López', '+529991234567');

insert into appointments (clinic_id, patient_id, doctor_id, starts_at, ends_at, reason)
values ('11111111-1111-1111-1111-111111111111',
        '33333333-3333-3333-3333-333333333333',
        '22222222-2222-2222-2222-222222222222',
        '2026-12-01 10:00-06', '2026-12-01 10:45-06', 'Limpieza');


-- =========================================================
-- PRUEBA TU PRIMER JOIN: la agenda con nombres, no ids
-- =========================================================
-- select a.starts_at, a.status, a.reason,
--        p.name || ' ' || p.last_name as paciente,
--        d.first_name || ' ' || d.last_name as doctor
-- from appointments a
-- join patients p on p.id = a.patient_id
-- join doctors  d on d.id = a.doctor_id
-- where a.clinic_id = '11111111-1111-1111-1111-111111111111'
-- order by a.starts_at;
