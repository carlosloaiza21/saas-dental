-- =========================================================
-- SaaS Dental - Migración 003: invitar usuarios a la clínica
-- Correr en Supabase: SQL Editor > New query > pegar > Run
-- (después de 002_roles_y_seguridad.sql)
-- =========================================================
--
-- Flujo:
--   1. El owner crea una invitación (correo + rol). La app le da un enlace con un token.
--   2. El owner manda el enlace por WhatsApp o correo.
--   3. La persona abre el enlace, se registra o inicia sesión CON ESE MISMO CORREO
--      y acepta: se crea su fila en clinic_members.
-- Se piden las dos cosas (enlace + correo) para que nadie pueda "robarse" una
-- invitación registrándose con el correo de otra persona.


-- ---------------------------------------------------------
-- 1. CORREO EN clinic_members
-- ---------------------------------------------------------
-- Los correos viven en auth.users, que Hasura no expone. Guardamos una copia
-- aquí para poder mostrar "quién es quién" en la pantalla de Equipo.
alter table clinic_members add column email text;

update clinic_members m
   set email = u.email
  from auth.users u
 where u.id = m.user_id
   and m.email is null;


-- ---------------------------------------------------------
-- 2. INVITACIONES
-- ---------------------------------------------------------
create table clinic_invitations (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users(id),
  clinic_id    uuid not null references clinics(id),
  email        text not null,
  role         member_role not null,
  -- Si se invita a un doctor, a qué perfil de doctor queda ligado su usuario
  doctor_id    uuid references doctors(id),
  -- El secreto que va en el enlace
  token        uuid not null unique default gen_random_uuid(),
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users(id),
  revoked_at   timestamptz,

  -- Solo hay un owner (el que creó la clínica); no se invita a otro
  check (role <> 'owner'),
  -- Un doctor invitado siempre se liga a un perfil de doctor
  check (role <> 'doctor' or doctor_id is not null),
  check (email = lower(trim(email)))
);

-- No dos invitaciones vigentes para el mismo correo en la misma clínica
create unique index clinic_invitations_one_pending
  on clinic_invitations (clinic_id, email)
  where accepted_at is null and revoked_at is null;

-- Igual que las demás tablas: nadie entra por la API REST de Supabase
alter table clinic_invitations enable row level security;
