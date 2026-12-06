-- Two-step login backup codes: 10 one-time codes made when two-step login is turned on, so a lost phone
-- doesn't lock someone out. Only a hash of each code is kept (never the code). Each can be used once.
-- Nobody can read this table from the app or a browser: only the server (service role) touches it.
-- Run this in the Supabase SQL editor. Safe to run twice.

create table if not exists public.backup_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists backup_codes_user_idx on public.backup_codes (user_id);
create unique index if not exists backup_codes_hash_idx on public.backup_codes (user_id, code_hash);

alter table public.backup_codes enable row level security;
grant all on public.backup_codes to service_role;
-- no policies on purpose: with row level security on and no policy, the app's own login and browsers see nothing
