-- ═══ RUN ONCE, IN ORDER (0056 to 0066), NEVER ALONE ═══
-- Do not re-run this file on its own. It re-creates functions (limit_of, guard_block_plan, enforce_invoice_limit,
-- the answers trigger, ...) as they were at this step, so running it alone after a newer file silently puts OLD versions
-- back. The only file that is safe to run again at any time is 0064_reassert_plan_functions.sql (it restores the final
-- versions). Order and checks: docs/go-live-checklist.md and supabase/migrations/README.md.
-- Plan limits for invoices, forms, answers and saved clients, plus the new Smart rules numbers.
-- Numbers come from the pricing planner (PLAN-GATES.md): Free none, Starter 10 invoices a month, 4 forms,
-- 500 answers a month, 10 saved clients; Pro unlimited.
--
-- THE SWITCH: nothing here does anything until the flag is turned on. Paid plans are not on sale yet, so with the
-- flag off every account behaves exactly as before (old Smart rules numbers, no other limits). Turn it on once
-- payments work:   update public.app_flags set on_ = true where key = 'plan_limits';
-- Turn it off again the same way with false. Run this file on staging first, then live (both databases stay identical).
--
-- Rules that never change: only NEW things are blocked. Anything already made stays, can be opened, edited and
-- exported, and going down a plan never deletes or hides anything.

create table if not exists public.app_flags (
  key  text primary key,
  on_  boolean not null default false
);
alter table public.app_flags enable row level security;  -- no policies: only functions below and the service role can read it
insert into public.app_flags (key, on_) values ('plan_limits', false) on conflict (key) do nothing;

create or replace function public.plans_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select on_ from public.app_flags where key = 'plan_limits'), false)
$$;

-- null means no limit
create or replace function public.limit_of(p text, what text) returns int
language sql stable security definer set search_path = public as $$
  select case what
    when 'bio_links'      then case p when 'free' then 3 when 'starter' then 10 else null end
    when 'smart_rules'    then case when public.plans_on()
                                 then case p when 'pro' then null else 0 end
                                 else case p when 'free' then 1 when 'starter' then 3 else null end end
    when 'invoices_month' then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    when 'forms'          then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 4 else null end end
    when 'answers_month'  then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 500 else null end end
    when 'clients'        then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    else null end
$$;

-- ───────────────────────── invoices a month
create or replace function public.enforce_invoice_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  lim := public.limit_of(public.plan_of(new.owner), 'invoices_month');
  if lim is not null then
    select count(*) into n from public.invoices where owner = new.owner and created_at >= date_trunc('month', now());
    if n >= lim then raise exception 'plan_limit:invoices:%', lim; end if;
  end if;
  return new;
end $$;
drop trigger if exists invoice_plan_limit on public.invoices;
create trigger invoice_plan_limit before insert on public.invoices
  for each row execute function public.enforce_invoice_limit();

-- ───────────────────────── forms
create or replace function public.enforce_form_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  lim := public.limit_of(public.plan_of(new.owner), 'forms');
  if lim is not null then
    select count(*) into n from public.forms where owner = new.owner;
    if n >= lim then raise exception 'plan_limit:forms:%', lim; end if;
  end if;
  return new;
end $$;
drop trigger if exists form_plan_limit on public.forms;
create trigger form_plan_limit before insert on public.forms
  for each row execute function public.enforce_form_limit();

-- ───────────────────────── answers a month (all of an owner's forms together)
-- A visitor who fills a full form sees the form's own "not taking answers right now" message (see src/app/f/[slug]/actions.ts).
create or replace function public.enforce_answer_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid; lim int; n int;
begin
  select owner into uid from public.forms where id = new.form_id;
  lim := public.limit_of(public.plan_of(uid), 'answers_month');
  if lim is not null then
    select count(*) into n from public.form_responses r join public.forms f on f.id = r.form_id
      where f.owner = uid and r.created_at >= date_trunc('month', now());
    if n >= lim then raise exception 'plan_limit:answers:%', lim; end if;
  end if;
  return new;
end $$;
drop trigger if exists answer_plan_limit on public.form_responses;
create trigger answer_plan_limit before insert on public.form_responses
  for each row execute function public.enforce_answer_limit();

-- ───────────────────────── saved clients
create or replace function public.enforce_client_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  lim := public.limit_of(public.plan_of(new.owner), 'clients');
  if lim is not null then
    select count(*) into n from public.invoice_clients where owner = new.owner;
    if n >= lim then raise exception 'plan_limit:clients:%', lim; end if;
  end if;
  return new;
end $$;
drop trigger if exists client_plan_limit on public.invoice_clients;
create trigger client_plan_limit before insert on public.invoice_clients
  for each row execute function public.enforce_client_limit();

-- UNDO (not run). To go back to before 0056 (do this with the flag off; nothing the person made is lost):
--   drop trigger if exists invoice_plan_limit on public.invoices;
--   drop trigger if exists form_plan_limit on public.forms;
--   drop trigger if exists answer_plan_limit on public.form_responses;
--   drop trigger if exists client_plan_limit on public.invoice_clients;
--   drop function if exists public.enforce_invoice_limit();  drop function if exists public.enforce_form_limit();
--   drop function if exists public.enforce_answer_limit();   drop function if exists public.enforce_client_limit();
--   -- put limit_of back to the version from 0020 (NOT 0004), with its locks:
--   create or replace function public.limit_of(p text, what text) returns int
--   language sql immutable set search_path = public as $$
--     select case what when 'smart_rules' then case p when 'free' then 1 when 'starter' then 3 else null end else null end
--   $$;
--   revoke execute on function public.limit_of(text,text) from public, anon, authenticated;
--   grant execute on function public.limit_of(text,text) to service_role;
--   drop function if exists public.plans_on();
--   drop table if exists public.invoice_usage;   -- created in 0057; drop it here too if 0057 was run
--   drop table if exists public.app_flags;
--   -- if 0058 or later was run, undo those first (newest first); they depend on app_flags and plans_on().
