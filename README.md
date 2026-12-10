# 🦷 SaaS Dental — Agenda para consultorios

Agenda multi-clínica para consultorios dentales: login, alta del consultorio, invitaciones al equipo, doctores, pacientes y agenda semanal con arrastrar y soltar.

**Stack:** Next.js 15 (App Router, TypeScript, Tailwind) · Supabase (Postgres + Auth) · Hasura (GraphQL + permisos por rol) · Apollo Client · FullCalendar

---

## Arquitectura

```
 Navegador (Next.js + Apollo)
   │  1. Login con Supabase Auth  ──────────►  Supabase Auth
   │                                             │ hook: mete clínica y rol en el token
   │  2. Queries GraphQL + token  ──────────►  Hasura
   │                                             │ valida el token, aplica permisos
   │                                             ▼
   │                                          Postgres (Supabase)
   │
   ├─ 3. /api/onboarding (servidor, admin secret) → crea clínica + owner
   └─ 4. /api/invitations/accept (servidor, admin secret) → une al invitado a la clínica
```

- **Supabase Auth** maneja usuarios y contraseñas.
- **Un hook de Postgres** (`custom_access_token_hook`) agrega al token los claims que Hasura necesita: `x-hasura-user-id`, `x-hasura-clinic-id` y el rol.
- **Hasura** expone GraphQL y filtra todo por `clinic_id = X-Hasura-Clinic-Id`: una clínica nunca ve datos de otra, aunque el frontend tuviera un bug.
- **Postgres** también protege: no hay citas empalmadas del mismo doctor (exclusion constraint) ni citas que terminen antes de empezar (check).

### Roles

| Rol | Agenda | Notas clínicas | Pacientes | Doctores | Datos de la clínica | Equipo e invitaciones |
|---|---|---|---|---|---|---|
| `owner` | ver todo; crear y editar cualquier cita | ver, escribir | ver, crear, editar | ver, crear, editar | ver, editar | invitar, cancelar, quitar |
| `doctor` | ver todo; crear y editar **solo sus citas** | ver, escribir (solo en sus citas) | ver, crear, editar | ver | ver | — |
| `receptionist` | ver todo; crear y editar cualquier cita | **no las ve** | ver, crear, editar | ver | ver | — |

- **Notas administrativas** (`appointments.notes`, "trae su radiografía"): las ve todo el equipo.
- **Notas clínicas** (`appointments.clinical_notes`): solo owner y doctores. Para recepción la columna no existe en Hasura.
- Un doctor solo puede agendar para su propio perfil (el que se liga al aceptar la invitación) y no puede pasarle una cita a otro doctor.

Nadie borra: pacientes y doctores se **desactivan** (`is_active`), y las citas se **cancelan** (`status`). El expediente se conserva.

### Invitaciones

1. El owner va a **Equipo → Invitar**, escribe el correo y el rol (si es doctor, elige su perfil de doctor). La app copia un enlace `/invitacion/<token>`.
2. El owner lo manda por WhatsApp o correo (la app no envía correos todavía). Vence en 7 días.
3. La persona abre el enlace, se registra o entra **con ese mismo correo** y presiona **Unirme**.

Se piden las dos cosas (enlace + correo) para que nadie use una invitación ajena. Por ahora cada cuenta pertenece a una sola clínica.

---

## Estructura

```
supabase/migrations/   SQL: tablas (001), roles/seguridad/hook (002), invitaciones (003) y notas clínicas (004)
hasura/metadata/       Tablas, relaciones y permisos de Hasura (versionado en git)
docker-compose.yml     Hasura local apuntando a tu Supabase
web/                   App Next.js
  src/app/login            Login, registro y "olvidé mi contraseña"
  src/app/restablecer      Poner contraseña nueva (llega desde el correo)
  src/app/onboarding       Crear el consultorio (primera vez)
  src/app/api/onboarding   Endpoint servidor que crea clínica + owner
  src/app/(app)/agenda     Calendario semanal
  src/app/(app)/pacientes  Lista, búsqueda, alta y edición
  src/app/(app)/doctores   Lista, alta y edición (solo owner)
  src/app/(app)/equipo     Miembros e invitaciones (solo owner)
  src/app/(app)/ajustes    Datos del consultorio y zona horaria (edita solo owner)
  src/app/invitacion       Página pública para aceptar una invitación
  src/app/api/invitations  Ver y aceptar invitaciones (servidor)
  src/lib/graphql.ts       Todas las queries y mutations
```

---

## Cómo levantarlo (local)

Necesitas: Node 20+, Docker Desktop y tu proyecto de Supabase.

### 1. Base de datos (Supabase)
1. Si no lo has hecho, corre `supabase/migrations/001_schema_inicial.sql` en **SQL Editor**.
2. Corre `supabase/migrations/002_roles_y_seguridad.sql` y luego `003_invitaciones.sql` y `004_notas_clinicas.sql`.
3. Activa el hook: **Authentication → Hooks → Customize Access Token (JWT) Claims** → Postgres → schema `public` → `custom_access_token_hook` → **Enable**.
4. Para "olvidé mi contraseña": en **Authentication → URL Configuration → Redirect URLs** agrega `http://localhost:3000/restablecer` (y la URL de producción cuando hagas deploy).
5. Para desarrollo, en **Authentication → Sign In / Providers → Email**, puedes desactivar **Confirm email** para no tener que confirmar cada cuenta de prueba.

### 2. Hasura (Docker)
```bash
cp .env.example .env     # llena SUPABASE_DB_URL, HASURA_ADMIN_SECRET y HASURA_JWT_SECRET
docker compose up
```
Abre http://localhost:8080/console (te pide el admin secret). Deberías ver las 5 tablas con sus permisos.

> **¿Qué va en `HASURA_JWT_SECRET`?** Revisa en Supabase **Project Settings → JWT Keys**. Si tu proyecto usa las llaves nuevas (asimétricas), usa la opción `jwk_url`; si usa el *Legacy JWT secret*, usa la opción `HS256`. Las dos están en `.env.example`.

### 3. App web
```bash
cd web
cp .env.local.example .env.local   # llena las variables
npm install
npm run dev
```
Abre http://localhost:3000 → **Regístrate** → crea tu consultorio → ¡a agendar!

¿Quieres usar la clínica de prueba "Dental Sonrisa" de la migración 001? Al final de `002_roles_y_seguridad.sql` está el `insert` para unirte a ella.

### 4. Verifica que todo compile
```bash
cd web
npm run typecheck
npm run build
```

---

## Para practicar (aprendizaje)

- **Rompe la regla de empalme:** agenda dos citas del mismo doctor a la misma hora. Postgres la rechaza y la app muestra el mensaje.
- **Prueba los permisos:** en la consola de Hasura, en GraphiQL, agrega los headers `x-hasura-role: receptionist` y `x-hasura-clinic-id: <id>` e intenta insertar un doctor.
- **Lee el token:** pega tu access token en jwt.io y busca `https://hasura.io/jwt/claims`.

## Siguientes versiones (backlog)

- Recordatorios por WhatsApp (Cloud API + cron)
- Enviar las invitaciones por correo/WhatsApp desde la app
- Horarios laborales y días bloqueados por doctor
- Pagos, abonos y presupuestos
- Expediente: notas clínicas, antecedentes y odontograma
- Sillones / gabinetes
- Usar la zona horaria de la clínica en la agenda (hoy usa la del navegador)
- GraphQL Codegen para generar los tipos de TypeScript
- Deploy: Vercel (web) + Hasura Cloud
