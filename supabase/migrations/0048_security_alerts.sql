-- "It wasn't me" (December 2026). Run in the Supabase SQL editor. Safe to run twice.
-- Every security email that has a red "It wasn't me" button gets one row here when it is sent. The button's link is
-- /not-me/<id>: the id is a random uuid nobody can guess, and it works for 7 days (checked in the page, not here).
-- reported_at is set the first time the button is confirmed, so pressing twice sends our team one report only.
-- Only the server (service role) reads or writes this table: row level security is on and there are no policies.
create table if not exists public.security_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  sent_to text not null,
  new_email text,
  created_at timestamptz not null default now(),
  reported_at timestamptz
);
create index if not exists security_alerts_user_idx on public.security_alerts (user_id, created_at desc);
alter table public.security_alerts enable row level security;

-- UNDO NOTE (not run): drop table public.security_alerts; in a NEW numbered migration. This deletes every stored alert and its "It wasn't me" links: take a backup first.
