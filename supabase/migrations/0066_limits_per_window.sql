-- 0066 · Limits counted per billing window: invoices SENT, forms PUBLISHED, open drafts capped. Run after 0065 (0056 to 0066, in order, once).
-- Safe to run more than once. Staging first, then live. Everything that limits anything is behind the same switch as 0056 (app_flags.plan_limits).
--
-- What this does (owner's decisions, 18 Dec 2026):
--   1. A window is one month counted from the person's BILLING DAY (subscriptions.anchor_day), not the calendar month and not their time zone.
--      A yearly plan still gets a fresh window every month. A short month uses its last day (billing day 31 gives 28 Feb). Moving from Pro to
--      Starter (or any new Starter plan) starts a window at zero: Pro work is never counted. accounts.time_zone is no longer used (the column stays, harmless).
--   2. Invoices: a slot is used the FIRST time an invoice is SENT (not when it is made). Drafts are free: making, deleting or abandoning one costs nothing.
--      Sending the same invoice again never costs a slot; deleting a sent invoice never gives one back. At most 10 open drafts at once on Starter (Free none).
--      The old "give the slot back for an untouched draft" trigger and the old per-month counter are gone (nothing reads invoice_usage any more).
--   3. Forms: a slot is used the FIRST time a form is PUBLISHED (status becomes open). Drafts, closing, reopening, editing and deleting cost nothing.
--      The old "forms at once" rule is replaced by this. Forms published before this file ran are marked as counted and never count.
--   4. Nothing counts while the switch is off, and Pro is never counted. The count starts at zero when the switch is turned on.

create table if not exists public.plan_usage (
  owner     uuid not null references auth.users(id) on delete cascade,
  kind      text not null check (kind in ('invoice', 'form')),
  win_start timestamptz not null,
  n         int  not null default 0,
  primary key (owner, kind, win_start)
);
alter table public.plan_usage enable row level security;   -- no policies: only the functions here and the service role read it
alter table public.invoices add column if not exists counted_at timestamptz;
alter table public.forms add column if not exists counted_at timestamptz;

-- invoices already sent and forms already published are marked as counted: they never use a slot
update public.invoices set counted_at = 'epoch' where sent_at is not null and counted_at is null;
update public.forms set counted_at = 'epoch' where status <> 'draft' and counted_at is null;

-- the old machinery: untouched-draft refund and the per-month invoice counter
drop trigger if exists refund_blank_draft_trg on public.invoices;
drop function if exists public.refund_blank_draft();
drop function if exists public.item_is_blank(jsonb);

-- limit_of: from 0066 (adds "drafts": how many open drafts at once; "invoices_month" now means invoices SENT per window, "forms" means forms PUBLISHED per window)
create or replace function public.limit_of(p text, what text) returns int
language sql stable security definer set search_path = public as $$
  select case what
    when 'bio_links'      then case p when 'free' then 3 when 'starter' then 10 else null end
    when 'smart_rules'    then case when public.plans_on()
                                 then case p when 'pro' then null when 'studio' then null else 0 end
                                 else case p when 'free' then 1 when 'starter' then 3 else null end end
    when 'invoices_month' then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    when 'drafts'         then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    when 'forms'          then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 4 else null end end
    when 'clients'        then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    when 'templates'      then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 1 else null end end
    when 'fonts'          then case when not public.plans_on() then null else case p when 'free' then 1 when 'starter' then 3 else null end end
    when 'history_days'   then case when public.plans_on()
                                 then case p when 'free' then 7 when 'starter' then 90 else null end
                                 else case p when 'free' then 7 when 'starter' then 30 else null end end
    else null end
$$;

-- window_edge: from 0066. The billing day of a month at 00:00 UTC; a short month uses its last day (anchor 31 gives 28 Feb).
create or replace function public.window_edge(m date, a int) returns timestamptz
language sql immutable as $$
  select (date_trunc('month', m)::date + (least(a, extract(day from (date_trunc('month', m) + interval '1 month - 1 day'))::int) - 1))::timestamp at time zone 'UTC'
$$;

-- limit_window: from 0066. The start and end of the owner's current monthly window, counted from their billing day
-- (subscriptions.anchor_day). A yearly plan gets a fresh window every month. No subscription row: the UTC calendar month.
create or replace function public.limit_window(uid uuid, at timestamptz default now()) returns timestamptz[]
language plpgsql stable security definer set search_path = public as $$
declare s record; a int; m date; st timestamptz;
begin
  select period_end, anchor_day into s from public.subscriptions where user_id = uid;
  m := date_trunc('month', at at time zone 'UTC')::date;
  if not found or s.period_end is null then
    return array[m::timestamp at time zone 'UTC', (m + interval '1 month')::timestamp at time zone 'UTC'];
  end if;
  a := coalesce(s.anchor_day, extract(day from s.period_end at time zone 'UTC')::int);
  st := public.window_edge(m, a);
  if st > at then m := (m - interval '1 month')::date; st := public.window_edge(m, a); end if;
  return array[st, public.window_edge((m + interval '1 month')::date, a)];
end $$;

-- count_first_send: from 0066. Returns true when it used a slot (false: switch off or no limit on the plan, nothing counted). One slot for the owner's current window; it only goes up. Nothing is counted while the switch is off
-- or on a plan with no limit (Pro). Raises plan_limit:<invoices|forms>:<number> when the window is already full (the sending is rolled back).
create or replace function public.count_first_send(uid uuid, p_kind text) returns boolean
language plpgsql security definer set search_path = public as $$
declare lim int; w timestamptz[]; cur int;
begin
  if not public.plans_on() then return false; end if;
  lim := public.limit_of(public.plan_of(uid), case p_kind when 'invoice' then 'invoices_month' else 'forms' end);
  if lim is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext('sends:' || p_kind || ':' || uid::text));
  w := public.limit_window(uid, now());
  insert into public.plan_usage (owner, kind, win_start, n) values (uid, p_kind, w[1], 1)
  on conflict (owner, kind, win_start) do update set n = public.plan_usage.n + 1
  returning n into cur;
  if cur > lim then raise exception 'plan_limit:%:%', case p_kind when 'invoice' then 'invoices' else 'forms' end, lim; end if;
  return true;
end $$;

-- send_usage_of / my_send_usage: from 0066. What the screens show: slots used in this window, when it started and when the next begins.
create or replace function public.send_usage_of(uid uuid, p_kind text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare w timestamptz[]; u int;
begin
  w := public.limit_window(uid, now());
  select n into u from public.plan_usage where owner = uid and plan_usage.kind = p_kind and win_start = w[1];
  return jsonb_build_object('used', coalesce(u, 0), 'win_start', w[1], 'win_end', w[2]);
end $$;
create or replace function public.my_send_usage(kind text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else public.send_usage_of(auth.uid(), kind) end
$$;

-- enforce_invoice_limit: from 0066. Only the number of OPEN DRAFTS at once is limited here (Starter 10, Free none). Sending is counted by count_invoice_send.
-- Drafts already over the number stay; only a new one is refused.
create or replace function public.enforce_invoice_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.status is distinct from 'draft' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'draft' then return new; end if;
  lim := public.limit_of(public.plan_of(new.owner), 'drafts');
  if lim is null then return new; end if;
  if lim = 0 then raise exception 'plan_limit:invoices:0'; end if;
  perform pg_advisory_xact_lock(hashtext('drafts:' || new.owner::text));
  select count(*) into n from public.invoices where owner = new.owner and status = 'draft';
  if n >= lim then raise exception 'plan_limit:drafts:%', lim; end if;
  return new;
end $$;

-- count_invoice_send: from 0066. The first time an invoice is SENT (sent_at is set) it uses one slot of the window. Later sends of the
-- same invoice never do. counted_at is set by this trigger only (the browser cannot write it).
create or replace function public.count_invoice_send() returns trigger
language plpgsql security definer set search_path = public as $$
declare browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
begin
  if browser then
    if tg_op = 'INSERT' then new.counted_at := null; else new.counted_at := old.counted_at; end if;
  end if;
  if new.sent_at is null or new.counted_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.sent_at is not null then new.counted_at := 'epoch'; return new; end if;  -- sent before counting existed: never counts
  new.counted_at := now();
  -- 1970 = "sent, but it never used a slot" (switch off, or Pro)
  if not public.count_first_send(new.owner, 'invoice') then new.counted_at := 'epoch'; end if;
  return new;
end $$;

-- enforce_form_limit: from 0066. Free (switch on) cannot make forms. A form uses a slot the first time it is PUBLISHED (status becomes open);
-- drafts, closing, reopening, editing and deleting cost nothing and give nothing back. Legacy forms are already marked counted by 0066.
create or replace function public.enforce_form_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
begin
  if browser then
    if tg_op = 'INSERT' then new.counted_at := null; else new.counted_at := old.counted_at; end if;
  end if;
  if tg_op = 'INSERT' and public.limit_of(public.plan_of(new.owner), 'forms') = 0 then raise exception 'plan_limit:forms:0'; end if;
  if new.status = 'open' and new.counted_at is null and (tg_op = 'INSERT' or old.status is distinct from 'open') then
    new.counted_at := now();
    if not public.count_first_send(new.owner, 'form') then new.counted_at := 'epoch'; end if;
  end if;
  return new;
end $$;

drop trigger if exists invoice_plan_limit on public.invoices;
create trigger invoice_plan_limit before insert or update of status on public.invoices
  for each row execute function public.enforce_invoice_limit();
drop trigger if exists invoice_send_count_trg on public.invoices;
create trigger invoice_send_count_trg before insert or update on public.invoices
  for each row execute function public.count_invoice_send();
drop trigger if exists form_plan_limit on public.forms;
create trigger form_plan_limit before insert or update on public.forms
  for each row execute function public.enforce_form_limit();

revoke all on function public.window_edge(date, int) from public, anon, authenticated;
revoke all on function public.limit_window(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.count_first_send(uuid, text) from public, anon, authenticated;
revoke all on function public.send_usage_of(uuid, text) from public, anon, authenticated;
grant execute on function public.window_edge(date, int), public.limit_window(uuid, timestamptz), public.count_first_send(uuid, text), public.send_usage_of(uuid, text) to service_role;
revoke all on function public.my_send_usage(text) from public, anon;
grant execute on function public.my_send_usage(text) to authenticated, service_role;
revoke all on public.plan_usage from anon, authenticated;

-- UNDO (not run): drop trigger invoice_send_count_trg on public.invoices; drop function count_invoice_send(); then put enforce_invoice_limit and
-- enforce_form_limit back from 0062 and 0057 (with their triggers: before insert only); drop table plan_usage; counted_at columns can stay.
