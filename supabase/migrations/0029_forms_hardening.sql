-- Forms, hardening (QA round, December 2026). Run this in the Supabase SQL editor after 0028. Safe to run twice.
--
-- 1. "Stop after N answers" can no longer be beaten by many people pressing Send at the same moment:
--    form_submit() locks the form, checks it is still open (status, close day, number of answers) and saves the answer
--    in one step, so the next sender waits and then sees the form is full.
-- 2. One visitor can't fill every slot: at most 5 answers to one form, and 30 answers to all forms, an hour from the
--    same visitor. A visitor is a scrambled code made on the server from their address and browser name; the address
--    itself is never stored, and the codes are cleared after a day.
-- 3. A form's close day ends at midnight West Africa time (UTC+1), the end of that day for the owner.
--
-- The per-minute cap on each form (guard_form_responses, 0018) stays as it is.
-- Only the server (service role) can call these functions or read the visitor table. Row level security stays on.

-- ───────────────────────── who sent what, for the hourly limit (no addresses, only scrambled codes)
create table if not exists public.form_sends (
  id         bigint generated always as identity primary key,
  form_id    uuid not null references public.forms(id) on delete cascade,
  visitor    text not null check (char_length(visitor) between 8 and 64),
  created_at timestamptz not null default now()
);
create index if not exists form_sends_visitor_idx on public.form_sends(visitor, created_at desc);
create index if not exists form_sends_form_visitor_idx on public.form_sends(form_id, visitor, created_at desc);
alter table public.form_sends enable row level security;
-- no policies: nobody but the service role can read or write it
revoke all on public.form_sends from anon, authenticated;

-- ───────────────────────── can this form take an answer from this visitor right now?
-- 'ok', 'missing' (no such form), 'closed' (draft, closed, past its day, or full) or 'busy' (this visitor sent too many)
create or replace function public.form_gate(p_form uuid, p_visitor text)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  f record;
  taken int;
begin
  select status, close_on, max_answers into f from public.forms where id = p_form;
  if not found then return 'missing'; end if;
  if f.status <> 'open' then return 'closed'; end if;
  -- the close day ends at midnight West Africa time (UTC+1) at the end of that day
  if f.close_on is not null and now() >= ((f.close_on + 1)::timestamp at time zone 'Africa/Lagos') then return 'closed'; end if;
  if f.max_answers is not null then
    select count(*) into taken from public.form_responses where form_id = p_form;
    if taken >= f.max_answers then return 'closed'; end if;
  end if;
  if p_visitor is not null and p_visitor <> '' then
    if (select count(*) from public.form_sends
        where form_id = p_form and visitor = p_visitor and created_at > now() - interval '1 hour') >= 5 then
      return 'busy';
    end if;
    if (select count(*) from public.form_sends
        where visitor = p_visitor and created_at > now() - interval '1 hour') >= 30 then
      return 'busy';
    end if;
  end if;
  return 'ok';
end $$;

-- ───────────────────────── save one answer, all checks and the save in one step
-- Returns { status, id, recent, total }: recent = answers to this form in the last hour (for the owner's email),
-- total = all answers to this form. status is 'ok', 'missing', 'closed' or 'busy'; only 'ok' saved anything.
create or replace function public.form_submit(p_form uuid, p_visitor text, p_answers jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  gate text;
  new_id uuid;
  recent int;
  total int;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'bad_answers';
  end if;
  -- the lock: two people sending at once now take turns here, so the count below is always up to date
  perform 1 from public.forms where id = p_form for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;

  gate := public.form_gate(p_form, p_visitor);
  if gate <> 'ok' then return jsonb_build_object('status', gate); end if;

  insert into public.form_responses (form_id, answers) values (p_form, p_answers) returning id into new_id;
  if p_visitor is not null and p_visitor <> '' then
    insert into public.form_sends (form_id, visitor) values (p_form, p_visitor);
  end if;
  -- tidy: the visitor codes are only needed for an hour; keep a day, then let them go
  delete from public.form_sends where created_at < now() - interval '1 day';

  select count(*) into recent from public.form_responses where form_id = p_form and created_at > now() - interval '1 hour';
  select count(*) into total from public.form_responses where form_id = p_form;
  return jsonb_build_object('status', 'ok', 'id', new_id, 'recent', recent, 'total', total);
end $$;

revoke all on function public.form_gate(uuid, text) from public, anon, authenticated;
revoke all on function public.form_submit(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.form_gate(uuid, text) to service_role;
grant execute on function public.form_submit(uuid, text, jsonb) to service_role;
