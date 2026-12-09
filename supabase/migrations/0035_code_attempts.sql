-- Wrong-code attempts per ACCOUNT (two-step codes, backup codes, email-change codes). The in-memory limits in the app
-- are counted per server and per address, so a script spread over many addresses could keep guessing. This table is
-- shared by every server and keyed by the account. Only the server (service role) touches it.
create table if not exists public.code_attempts (
  id bigserial primary key,
  user_id uuid not null,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists code_attempts_lookup on public.code_attempts (user_id, kind, at desc);
alter table public.code_attempts enable row level security;
-- no policies on purpose: nobody can read or write it from a browser
revoke all on public.code_attempts from anon, authenticated;
