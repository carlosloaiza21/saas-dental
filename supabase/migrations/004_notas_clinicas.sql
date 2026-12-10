-- =========================================================
-- SaaS Dental - Migración 004: notas clínicas de la cita
-- Correr en Supabase: SQL Editor > New query > pegar > Run
-- (después de 003_invitaciones.sql)
-- =========================================================
--
-- appointments.notes sigue siendo para notas ADMINISTRATIVAS ("trae su radiografía"):
-- las ve todo el equipo, recepción incluida.
-- appointments.clinical_notes es información médica: en Hasura solo la ven
-- y escriben el owner y los doctores. Recepción ni siquiera sabe que existe.

alter table appointments add column clinical_notes text;
