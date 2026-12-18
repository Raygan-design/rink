-- ═══ RUN ONCE, IN ORDER (0056 to 0064), NEVER ALONE ═══
-- Do not re-run this file on its own. It re-creates functions (limit_of, guard_block_plan, enforce_invoice_limit,
-- the answers trigger, ...) as they were at this step, so running it alone after a newer file silently puts OLD versions
-- back. The only file that is safe to run again at any time is 0064_reassert_plan_functions.sql (it restores the final
-- versions). Order and checks: docs/go-live-checklist.md and supabase/migrations/README.md.
-- Plan limits, round two (run after 0056; safe to run again).
--   1. No limit on form answers any more (Google Forms is free and unlimited; a cap would stop a form that is working).
--   2. Invoices a month are counted in a counter that deleting an invoice does NOT lower, so "make 10, delete them, make
--      10 more" no longer works.
--   3. Two requests at the same moment can no longer both slip past a limit (a short lock per owner).
-- Everything is still behind the switch (app_flags.plan_limits). Off = nothing is limited.

-- 1. answers: gone
drop trigger if exists answer_plan_limit on public.form_responses;
drop function if exists public.enforce_answer_limit();

create or replace function public.limit_of(p text, what text) returns int
language sql stable security definer set search_path = public as $$
  select case what
    when 'bio_links'      then case p when 'free' then 3 when 'starter' then 10 else null end
    when 'smart_rules'    then case when public.plans_on()
                                 then case p when 'pro' then null else 0 end
                                 else case p when 'free' then 1 when 'starter' then 3 else null end end
    when 'invoices_month' then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    when 'forms'          then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 4 else null end end
    when 'clients'        then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    else null end
$$;

-- 2. invoices a month: a counter per owner and month. It only goes up. No policies: only these functions read it.
create table if not exists public.invoice_usage (
  owner uuid not null references auth.users(id) on delete cascade,
  month date not null,
  n     int  not null default 0,
  primary key (owner, month)
);
alter table public.invoice_usage enable row level security;

create or replace function public.enforce_invoice_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; m date := date_trunc('month', now() at time zone 'utc')::date; cur int;
begin
  perform pg_advisory_xact_lock(hashtext('invoices:' || new.owner::text));
  -- first invoice we count this month starts from the invoices already made this month
  insert into public.invoice_usage (owner, month, n)
    values (new.owner, m, (select count(*) from public.invoices where owner = new.owner and created_at >= m) + 1)
  on conflict (owner, month) do update set n = public.invoice_usage.n + 1
  returning n into cur;
  lim := public.limit_of(public.plan_of(new.owner), 'invoices_month');
  if lim is not null and cur > lim then raise exception 'plan_limit:invoices:%', lim; end if;
  return new;
end $$;

-- 3. forms and saved clients: same checks, with the lock
create or replace function public.enforce_form_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  perform pg_advisory_xact_lock(hashtext('forms:' || new.owner::text));
  lim := public.limit_of(public.plan_of(new.owner), 'forms');
  if lim is not null then
    select count(*) into n from public.forms where owner = new.owner;
    if n >= lim then raise exception 'plan_limit:forms:%', lim; end if;
  end if;
  return new;
end $$;

create or replace function public.enforce_client_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  perform pg_advisory_xact_lock(hashtext('clients:' || new.owner::text));
  lim := public.limit_of(public.plan_of(new.owner), 'clients');
  if lim is not null then
    select count(*) into n from public.invoice_clients where owner = new.owner;
    if n >= lim then raise exception 'plan_limit:clients:%', lim; end if;
  end if;
  return new;
end $$;

-- UNDO (not run). To go back to the state after 0056: re-run the function bodies from 0056 (enforce_invoice_limit,
-- enforce_form_limit, enforce_client_limit, limit_of), re-create enforce_answer_limit() and the trigger answer_plan_limit
-- from 0056, then  drop table if exists public.invoice_usage;  To go back further, use the UNDO note at the end of 0056.
