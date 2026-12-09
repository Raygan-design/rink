-- Run by the nightly backup (.github/workflows/backup.yml) on every backup database in Neon. Safe to run many times.
-- A backup copy of Rink's data lives on plain Postgres (Neon), which has no Supabase pieces. This adds the few
-- stand-ins the copied tables refer to (the "auth" users list, auth.uid(), and the three roles), so the copy loads.
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, created_at timestamptz);
create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create or replace function auth.role() returns text language sql stable as $$ select 'anon'::text $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop;
end $$;
