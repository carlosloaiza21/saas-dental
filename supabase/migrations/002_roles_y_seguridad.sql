-- =========================================================
-- SaaS Dental - Migración 002: roles, seguridad y reglas de agenda
-- Correr en Supabase: SQL Editor > New query > pegar > Run
-- (después de 001_schema_inicial.sql)
-- =========================================================


-- ---------------------------------------------------------
-- 1. MIEMBROS DE LA CLÍNICA (quién trabaja en qué clínica y con qué rol)
-- ---------------------------------------------------------
-- Relación: un usuario puede estar en una clínica con un rol.
-- Es la tabla que le dice a Hasura "este usuario es owner de la clínica X".
create type member_role as enum ('owner', 'doctor', 'receptionist');

create table clinic_members (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  clinic_id   uuid not null references clinics(id),
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        member_role not null,
  unique (clinic_id, user_id)          -- un usuario no se repite en la misma clínica
);


-- ---------------------------------------------------------
-- 2. NO EMPALMAR CITAS DEL MISMO DOCTOR
-- ---------------------------------------------------------
-- Esta regla vive en la base de datos: aunque haya un bug en el frontend,
-- Postgres rechaza dos citas del mismo doctor que se crucen en horario.
-- tstzrange(inicio, fin) = el rango de la cita; && = "se enciman".
-- Las citas canceladas o en las que el paciente no llegó no bloquean el horario.
create extension if not exists btree_gist with schema extensions;

alter table appointments
  add constraint appointments_no_overlap
  exclude using gist (
    doctor_id with =,
    tstzrange(starts_at, ends_at) with &&
  )
  where (status not in ('cancelled', 'no_show'));


-- ---------------------------------------------------------
-- 3. updated_at AUTOMÁTICO
-- ---------------------------------------------------------
-- Un trigger que actualiza updated_at cada vez que se modifica una fila,
-- para no depender de que el código se acuerde de hacerlo.
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger clinics_updated_at      before update on clinics      for each row execute function set_updated_at();
create trigger doctors_updated_at      before update on doctors      for each row execute function set_updated_at();
create trigger patients_updated_at     before update on patients     for each row execute function set_updated_at();
create trigger appointments_updated_at before update on appointments for each row execute function set_updated_at();


-- ---------------------------------------------------------
-- 4. BLOQUEAR LA API AUTOMÁTICA DE SUPABASE
-- ---------------------------------------------------------
-- Supabase expone todas las tablas en su propia API REST.
-- Como nuestra API es Hasura, activamos RLS sin políticas: nadie entra por ahí.
-- Hasura se conecta como el usuario "postgres" (dueño de las tablas),
-- que no está sujeto a RLS, así que Hasura sí puede leer y escribir.
alter table clinics        enable row level security;
alter table doctors        enable row level security;
alter table patients       enable row level security;
alter table appointments   enable row level security;
alter table clinic_members enable row level security;


-- ---------------------------------------------------------
-- 5. HOOK DE JWT: meter clínica y rol en el token para Hasura
-- ---------------------------------------------------------
-- Cada vez que Supabase genera el token de login, llama esta función.
-- Le agregamos los "claims" que Hasura lee para saber quién eres:
--   x-hasura-user-id, x-hasura-clinic-id, x-hasura-default-role
-- Si el usuario aún no tiene clínica, su rol es "pending" (no ve nada)
-- y la app lo manda a crear su clínica.
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims      jsonb;
  v_user_id   uuid := (event->>'user_id')::uuid;
  v_clinic_id uuid;
  v_role      text;
begin
  claims := event->'claims';

  select m.clinic_id, m.role::text
    into v_clinic_id, v_role
    from public.clinic_members m
   where m.user_id = v_user_id
   order by m.created_at
   limit 1;

  if not found then
    claims := claims || jsonb_build_object(
      'https://hasura.io/jwt/claims', jsonb_build_object(
        'x-hasura-default-role',  'pending',
        'x-hasura-allowed-roles', jsonb_build_array('pending'),
        'x-hasura-user-id',       v_user_id::text
      )
    );
  else
    claims := claims || jsonb_build_object(
      'https://hasura.io/jwt/claims', jsonb_build_object(
        'x-hasura-default-role',  v_role,
        'x-hasura-allowed-roles', jsonb_build_array(v_role),
        'x-hasura-user-id',       v_user_id::text,
        'x-hasura-clinic-id',     v_clinic_id::text
      )
    );
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;

-- Solo el servicio de Auth de Supabase puede ejecutar el hook
grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;

-- ...y leer la tabla de miembros (tiene RLS, por eso necesita su política)
grant select on table public.clinic_members to supabase_auth_admin;
create policy "auth admin lee miembros"
  on public.clinic_members
  as permissive for select
  to supabase_auth_admin
  using (true);

-- IMPORTANTE: después de correr esto, actívalo en el dashboard:
-- Authentication > Hooks > Customize Access Token (JWT) Claims
--   > Postgres > schema public > función custom_access_token_hook > Enable


-- ---------------------------------------------------------
-- 6. (OPCIONAL) Usar la clínica de prueba de la migración 001
-- ---------------------------------------------------------
-- Si quieres entrar a "Dental Sonrisa" en vez de crear una clínica nueva:
-- 1) Regístrate en la app.
-- 2) Busca tu id en Authentication > Users.
-- 3) Corre esto con tu id:
--
-- insert into clinic_members (clinic_id, user_id, role)
-- values ('11111111-1111-1111-1111-111111111111', 'TU-USER-ID-AQUI', 'owner');
--
-- 4) Cierra sesión y vuelve a entrar (para que el token traiga la clínica).
