-- 0064 · Reassert the plan functions and triggers (the FINAL versions after 0056 to 0066).
-- THE ONLY PLAN FILE THAT IS SAFE TO RUN AGAIN, at any time, any number of times, even by itself.
--
-- Why it exists: 0056 to 0063 re-create the same functions several times (limit_of, guard_block_plan, enforce_invoice_limit, ...).
-- Running an old file again on its own silently puts an OLD version back. This file puts the newest version of every plan
-- function and trigger back, and removes the old answers limit. Normal use: run it once, after 0063, with the flag off (it already holds the 0065 QR lock and the 0066 window counting too, so running 0065 after it is fine and changes nothing).
-- Repair use: if an old plan file was run alone by mistake, run this one straight after.
-- It does not change data and does not touch the switch (app_flags.plan_limits keeps its value).
-- Every definition below is copied from the newest file that defines it (named in the comment above it). If you change a plan
-- function in a later file, copy the new version in here too (and add a line to src/lib/plan-loopholes.sql.test.ts).
-- Run order: docs/go-live-checklist.md.

-- ───────────────────────── things the functions below read (all "if not exists"; nothing is changed if they are there)
create table if not exists public.app_flags (key text primary key, on_ boolean not null default false);
alter table public.app_flags enable row level security;
insert into public.app_flags (key, on_) values ('plan_limits', false) on conflict (key) do nothing;
create table if not exists public.invoice_usage (owner uuid not null references auth.users(id) on delete cascade, month date not null, n int not null default 0, primary key (owner, month));
alter table public.invoice_usage enable row level security;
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
alter table public.accounts add column if not exists time_zone text not null default 'UTC';
alter table public.accounts add column if not exists time_zone_at timestamptz;
alter table public.invoices add column if not exists create_key text;
alter table public.invoices add column if not exists bill_to jsonb;
create unique index if not exists invoices_create_key_idx on public.invoices (owner, create_key) where create_key is not null;
alter table public.subscriptions add column if not exists anchor_day int;
alter table public.subscriptions add column if not exists last_checked_at timestamptz;

-- ───────────────────────── 0057: no limit on form answers (an old limit would stop a form that is working)
drop trigger if exists answer_plan_limit on public.form_responses;
drop function if exists public.enforce_answer_limit();

-- ───────────────────────── helpers
-- plans_on: from 0056
create or replace function public.plans_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select on_ from public.app_flags where key = 'plan_limits'), false)
$$;

-- rank_of: from 0058
create or replace function public.rank_of(p text) returns int
language sql immutable as $$ select case p when 'free' then 0 when 'starter' then 1 else 2 end $$;

-- plan_of: from 0061
create or replace function public.plan_of(uid uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_plan text; s record;
begin
  select plan into v_plan from public.accounts where user_id = uid;
  v_plan := coalesce(v_plan, 'free');
  select period_end, cancel_at_period_end into s from public.subscriptions where user_id = uid;
  if found then
    if s.period_end + interval '7 days' < now() then return 'free'; end if;
    if s.cancel_at_period_end and s.period_end <= now() then return 'free'; end if;
  end if;
  return v_plan;
end $$;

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


-- font_allowed: from 0063
create or replace function public.font_allowed(p text, f text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare idx int; cap int;
begin
  idx := array_position(array['space-grotesk', 'inter', 'dm-sans', 'poppins', 'playfair', 'fraunces'], f);
  if idx is null then return false; end if;           -- not one of our fonts
  cap := public.limit_of(p, 'fonts');                  -- Free 1, Starter 3, Pro null (all) while plans are on
  return cap is null or idx <= cap;
end $$;

-- owner_tz: from 0062
create or replace function public.owner_tz(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select public.safe_tz(coalesce((select time_zone from public.accounts where user_id = uid), 'UTC'))
$$;

-- the old untouched-draft machinery (0062) is gone: see 0066
drop trigger if exists refund_blank_draft_trg on public.invoices;
drop function if exists public.refund_blank_draft();
drop function if exists public.item_is_blank(jsonb);

-- working_rules: from 0058
create or replace function public.working_rules(r jsonb) returns int
language sql immutable as $$
  select count(*)::int from jsonb_array_elements(case when jsonb_typeof(r) = 'array' then r else '[]'::jsonb end) e
  where e->'enabled' = 'true'::jsonb and coalesce(e->'paused_by_plan', 'false'::jsonb) in ('false'::jsonb, 'null'::jsonb)
$$;

-- rules_shape_ok: from 0058
create or replace function public.rules_shape_ok(r jsonb) returns boolean
language sql immutable as $$
  select r is null or jsonb_typeof(r) <> 'array' or not exists (
    select 1 from jsonb_array_elements(r) e
    where jsonb_typeof(e) <> 'object' or jsonb_typeof(e->'enabled') is distinct from 'boolean'
       or (e->'paused_by_plan' is not null and jsonb_typeof(e->'paused_by_plan') not in ('boolean', 'null')))
$$;

-- ───────────────────────── invoices, forms, clients (the limit triggers)
-- enforce_client_limit: from 0057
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

-- ───────────────────────── triggers on invoices, forms, clients (0056)
-- invoice_plan_limit, invoice_send_count_trg, form_plan_limit: from 0066
drop trigger if exists invoice_plan_limit on public.invoices;
create trigger invoice_plan_limit before insert or update of status on public.invoices
  for each row execute function public.enforce_invoice_limit();
drop trigger if exists invoice_send_count_trg on public.invoices;
create trigger invoice_send_count_trg before insert or update on public.invoices
  for each row execute function public.count_invoice_send();
drop trigger if exists form_plan_limit on public.forms;
create trigger form_plan_limit before insert or update on public.forms
  for each row execute function public.enforce_form_limit();


-- client_plan_limit: from 0056
drop trigger if exists client_plan_limit on public.invoice_clients;
create trigger client_plan_limit before insert on public.invoice_clients
  for each row execute function public.enforce_client_limit();

-- ───────────────────────── cards, fonts, photo background, templates
-- guard_block_plan: from 0063
create or replace function public.guard_block_plan() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid; pf text; plan text; need int; nf text; of2 text := null; kind_changed boolean := true;
begin
  if coalesce(auth.role(), '') = 'service_role' or not public.plans_on() then return new; end if;
  perform pg_advisory_xact_lock(hashtext('fonts:' || new.page_id::text));
  if tg_op = 'UPDATE' then of2 := nullif(old.data->>'font', ''); kind_changed := new.kind is distinct from old.kind; end if;
  select owner, coalesce(nullif(theme->>'font', ''), 'space-grotesk') into uid, pf from public.pages where id = new.page_id;
  plan := public.plan_of(uid);
  -- cards: only when a card is added or changes kind (a card already on the page stays)
  if kind_changed then
    need := case new.kind when 'countdown' then 1 when 'form' then 2 else 0 end;
    if need > public.rank_of(plan) then raise exception 'plan_feature:card:%', new.kind; end if;
  end if;
  -- fonts: a NEW font on a card must be one the plan can use. Same font as before, or the page's own font, is fine.
  nf := nullif(new.data->>'font', '');
  if nf is not null and nf is distinct from of2 and nf is distinct from pf and not public.font_allowed(plan, nf) then
    raise exception 'plan_feature:fonts';
  end if;
  return new;
end $$;

-- guard_block_plan: from 0063
drop trigger if exists guard_block_plan on public.blocks;
create trigger guard_block_plan before insert or update of kind, data on public.blocks
  for each row execute function public.guard_block_plan();

-- guard_page_plan: from 0063
create or replace function public.guard_page_plan() returns trigger
language plpgsql security definer set search_path = public as $$
declare plan text; lim int; nf text; of_ text := null; ob text := null;
        n_new int := 0; n_old int := 0; t_new jsonb; t_old jsonb; theme_changed boolean := true; billing_changed boolean := true;
begin
  if coalesce(auth.role(), '') = 'service_role' or not public.plans_on() then return new; end if;
  perform pg_advisory_xact_lock(hashtext('fonts:' || new.id::text));
  plan := public.plan_of(new.owner);
  if tg_op = 'UPDATE' then
    of_ := coalesce(nullif(old.theme->>'font', ''), 'space-grotesk'); ob := old.theme->>'bgMode';
    theme_changed := new.theme is distinct from old.theme; billing_changed := new.billing is distinct from old.billing;
  end if;
  if theme_changed then
    -- photo background
    if new.theme->>'bgMode' = 'image' and ob is distinct from 'image' and plan = 'free' then raise exception 'plan_feature:background_photo'; end if;
    -- page font: a NEW font must be one the plan can use (a missing font counts as the default, space-grotesk)
    nf := coalesce(nullif(new.theme->>'font', ''), 'space-grotesk');
    if nf is distinct from of_ and not public.font_allowed(plan, nf) then raise exception 'plan_feature:fonts'; end if;
  end if;
  -- saved invoice templates (unchanged from 0058)
  if billing_changed then
    t_new := new.billing->'templates';
    if jsonb_typeof(t_new) = 'array' then n_new := jsonb_array_length(t_new); end if;
    if tg_op = 'UPDATE' then t_old := old.billing->'templates'; if jsonb_typeof(t_old) = 'array' then n_old := jsonb_array_length(t_old); end if; end if;
    lim := public.limit_of(plan, 'templates');
    if lim is not null and n_new > lim and n_new > n_old then raise exception 'plan_limit:templates:%', lim; end if;
  end if;
  return new;
end $$;

-- guard_page_plan: from 0063
drop trigger if exists guard_page_plan on public.pages;
create trigger guard_page_plan before insert or update of theme, billing on public.pages
  for each row execute function public.guard_page_plan();

-- ───────────────────────── Smart page rules
-- enforce_smart_rule_limit: from 0058
create or replace function public.enforce_smart_rule_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n_new int; n_old int := 0; w_new int; w_old int := 0;
begin
  if coalesce(auth.role(), '') = 'service_role' then return new; end if;
  if public.plans_on() and coalesce(auth.role(), '') in ('authenticated', 'anon') and not public.rules_shape_ok(new.smart_rules) then
    raise exception 'plan_limit:smart_rules:shape';
  end if;
  lim := public.limit_of(public.plan_of(new.owner), 'smart_rules');
  if lim is null then return new; end if;
  n_new := case when jsonb_typeof(new.smart_rules) = 'array' then jsonb_array_length(new.smart_rules) else 0 end;
  w_new := public.working_rules(new.smart_rules);
  if tg_op = 'UPDATE' then
    n_old := case when jsonb_typeof(old.smart_rules) = 'array' then jsonb_array_length(old.smart_rules) else 0 end;
    w_old := public.working_rules(old.smart_rules);
  end if;
  if (n_new > lim and n_new > n_old) or (w_new > lim and w_new > w_old) then raise exception 'plan_limit:smart_rules:%', lim; end if;
  return new;
end $$;

-- smart_rule_limit: from 0058
drop trigger if exists smart_rule_limit on public.pages;
create trigger smart_rule_limit before insert or update of smart_rules on public.pages
  for each row execute function public.enforce_smart_rule_limit();

-- ───────────────────────── the switch re-applies every plan
-- reapply_plans_on_flag: from 0058
create or replace function public.reapply_plans_on_flag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.key = 'plan_limits' and (tg_op = 'INSERT' or new.on_ is distinct from old.on_) then
    perform public.apply_plan(a.user_id, a.plan) from public.accounts a;
  end if;
  return new;
end $$;

-- reapply_plans_on_flag: from 0058
drop trigger if exists reapply_plans_on_flag on public.app_flags;
create trigger reapply_plans_on_flag after insert or update on public.app_flags
  for each row execute function public.reapply_plans_on_flag();

-- ───────────────────────── invoices: created date, sent invoices, Bill to
-- guard_invoice_created: from 0058
create or replace function public.guard_invoice_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') and new.created_at is distinct from old.created_at then new.created_at := old.created_at; end if;
  return new;
end $$;

-- guard_invoice_created: from 0058
drop trigger if exists guard_invoice_created on public.invoices;
create trigger guard_invoice_created before update of created_at on public.invoices
  for each row execute function public.guard_invoice_created();

-- guard_invoice_sent: from 0062
create or replace function public.guard_invoice_sent() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
begin
  -- the copy of the client's details is made the moment an invoice is sent, whoever sends it (the browser, the server, a payment on a draft)
  if new.sent_at is not null and old.sent_at is null and new.client_id is not null and new.bill_to is null then
    select name, email, phone into c from public.invoice_clients where id = new.client_id;
    if found then new.bill_to := jsonb_build_object('name', c.name, 'email', coalesce(c.email, ''), 'phone', coalesce(c.phone, '')); end if;
  end if;
  if not browser or not public.plans_on() then return new; end if;

  if old.sent_at is not null then
    if new.sent_at is distinct from old.sent_at then raise exception 'sent_invoice:locked'; end if;
    if new.status = 'draft' then raise exception 'sent_invoice:locked'; end if;
    if new.number is distinct from old.number then raise exception 'sent_invoice:locked'; end if;
    -- the client: it may be taken away only when the client was deleted (the copy is kept), and given once to a sent invoice that never had one
    if new.client_id is distinct from old.client_id and not (
         new.client_id is null and new.bill_to is not null
         or old.client_id is null and old.bill_to is null) then
      raise exception 'sent_invoice:locked';
    end if;
  end if;

  -- Free cannot send, and cannot turn on automatic reminders
  if public.plan_of(new.owner) = 'free' then
    if new.sent_at is not null and old.sent_at is null then raise exception 'plan_feature:send'; end if;
    if coalesce(new.auto_remind, false) and not coalesce(old.auto_remind, false) then raise exception 'plan_feature:send'; end if;
  end if;
  return new;
end $$;

-- guard_invoice_sent_trg: from 0062
drop trigger if exists guard_invoice_sent_trg on public.invoices;
create trigger guard_invoice_sent_trg before update on public.invoices
  for each row execute function public.guard_invoice_sent();

-- keep_bill_to_on_client_delete: from 0062
create or replace function public.keep_bill_to_on_client_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.invoices
    set bill_to = jsonb_build_object('name', old.name, 'email', coalesce(old.email, ''), 'phone', coalesce(old.phone, ''))
    where client_id = old.id and sent_at is not null and bill_to is null;
  return old;
end $$;

-- keep_bill_to_trg: from 0062
drop trigger if exists keep_bill_to_trg on public.invoice_clients;
create trigger keep_bill_to_trg before delete on public.invoice_clients
  for each row execute function public.keep_bill_to_on_client_delete();

-- ───────────────────────── Insights: history and filters (the *_raw functions are made by 0058 and are not touched here)
-- stats_guard: from 0063
create or replace function public.stats_guard(p_days int, p_from date, p_tz text, p_filters jsonb, p_is_range boolean) returns void
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); plan text; hist int; today date; d int;
begin
  plan := public.plan_of(uid);
  hist := public.limit_of(plan, 'history_days');
  if hist is not null then
    if p_is_range then
      if p_from is null then raise exception 'plan_limit:history:%', hist; end if;
      today := least((now() at time zone 'UTC')::date, (now() at time zone public.safe_tz(p_tz))::date);
      if (today - p_from + 1) > hist then raise exception 'plan_limit:history:%', hist; end if;
    else
      d := case when p_days in (7, 30, 90) then p_days else 7 end;
      if d > hist then raise exception 'plan_limit:history:%', hist; end if;
    end if;
  end if;
  if p_is_range and public.plans_on() and plan = 'free' and coalesce(public.clean_filters2(p_filters), '{}'::jsonb) <> '{}'::jsonb then
    raise exception 'plan_feature:filters';
  end if;
end $$;

-- ───────────────────────── raw click history, lifetime totals, clicks this month (0063)
-- history_days_of: from 0063
create or replace function public.history_days_of(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when public.plans_on() then public.limit_of(public.plan_of(uid), 'history_days') else null end
$$;

-- my_lifetime_totals: from 0063
create or replace function public.my_lifetime_totals() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'clicks', coalesce((select sum(t.n) from public.analytics_totals t where t.kind = 'link_clicks' and t.subject in (select id from public.links where owner = auth.uid())), 0),
    'views',  coalesce((select sum(t.n) from public.analytics_totals t where t.kind = 'page_views' and t.subject in (select id from public.pages where owner = auth.uid())), 0))
$$;

-- clicks_this_month: from 0063
create or replace function public.clicks_this_month(uid uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select case when coalesce(auth.role(), '') = 'service_role' or uid = auth.uid()
    then coalesce((select n from public.click_counters where owner = uid and month = date_trunc('month', now())::date), 0)
    else 0 end
$$;

-- ───────────────────────── billing renewals (0061)
-- charge_period: from 0061
create or replace function public.charge_period(p_user uuid, p_key text, p_kind text, p_expect jsonb, p_sub jsonb, p_pay jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_no bigint; n int;
begin
  if p_pay is not null and coalesce((p_pay->>'amount')::numeric, 0) > 0 then
    insert into public.payments (user_id, plan, period, currency, amount, status, method_label, method_kind, method_last4, period_start, period_end, idempotency_key, kind)
    values (p_user, p_pay->>'plan', p_pay->>'period', p_pay->>'currency', (p_pay->>'amount')::numeric, 'paid', p_pay->>'method_label',
            p_pay->>'method_kind', p_pay->>'method_last4', (p_pay->>'period_start')::timestamptz, (p_pay->>'period_end')::timestamptz, p_key, p_kind)
    on conflict (idempotency_key) do nothing
    returning id, receipt_no into v_id, v_no;
    if v_id is null then return jsonb_build_object('ok', false, 'reason', 'duplicate'); end if;
  end if;

  if p_expect is null then
    insert into public.subscriptions (user_id, plan, period, currency, amount, status, period_end, cancel_at_period_end, method_id, last_failed_at, retry_count, past_due_reason, pending_plan, pending_period, reminder_sent_for, anchor_day, updated_at)
    values (p_user, p_sub->>'plan', p_sub->>'period', p_sub->>'currency', (p_sub->>'amount')::numeric, 'active', (p_sub->>'period_end')::timestamptz, false,
            nullif(p_sub->>'method_id', '')::uuid, null, 0, null, null, null, null,
            coalesce(nullif(p_sub->>'anchor_day', '')::int, extract(day from (p_sub->>'period_end')::timestamptz at time zone 'UTC')::int), now())
    on conflict (user_id) do nothing;
  else
    update public.subscriptions set
      plan = p_sub->>'plan', period = p_sub->>'period', currency = p_sub->>'currency', amount = (p_sub->>'amount')::numeric,
      status = 'active', period_end = (p_sub->>'period_end')::timestamptz, cancel_at_period_end = false,
      method_id = coalesce(nullif(p_sub->>'method_id', '')::uuid, method_id), last_failed_at = null, retry_count = 0, past_due_reason = null,
      pending_plan = p_sub->>'pending_plan', pending_period = p_sub->>'pending_period', reminder_sent_for = null,
      anchor_day = coalesce(nullif(p_sub->>'anchor_day', '')::int, anchor_day), updated_at = now()
    where user_id = p_user and period_end = (p_expect->>'period_end')::timestamptz and status = p_expect->>'status' and plan = p_expect->>'plan'
      and (not (p_expect ? 'cancel_at_period_end') or cancel_at_period_end is not distinct from (p_expect->>'cancel_at_period_end')::boolean)
      and (not (p_expect ? 'pending_plan') or pending_plan is not distinct from (p_expect->>'pending_plan'))
      and (not (p_expect ? 'pending_period') or pending_period is not distinct from (p_expect->>'pending_period'));
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'billing_conflict'; end if; -- rolls back the payment above too

  perform public.apply_plan(p_user, p_sub->>'plan');
  return jsonb_build_object('ok', true, 'payment_id', v_id, 'receipt_no', v_no);
end $$;

-- fail_period: from 0061
create or replace function public.fail_period(p_user uuid, p_key text, p_expect jsonb, p_reason text, p_pay jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; n int;
begin
  if p_pay is not null then
    insert into public.payments (user_id, plan, period, currency, amount, status, method_label, method_kind, method_last4, period_start, period_end, idempotency_key, kind)
    values (p_user, p_pay->>'plan', p_pay->>'period', p_pay->>'currency', (p_pay->>'amount')::numeric, 'failed', p_pay->>'method_label',
            p_pay->>'method_kind', p_pay->>'method_last4', null, null, p_key, 'failed')
    on conflict (idempotency_key) do nothing
    returning id into v_id;
    if v_id is null then return jsonb_build_object('ok', false, 'reason', 'duplicate'); end if;
  end if;
  update public.subscriptions set
    retry_count = case when status = 'past_due' then retry_count + 1 else 0 end,
    last_failed_at = case when status = 'past_due' then last_failed_at else now() end,
    status = 'past_due', past_due_reason = p_reason, updated_at = now()
  where user_id = p_user and period_end = (p_expect->>'period_end')::timestamptz and status = p_expect->>'status'
    and (not (p_expect ? 'cancel_at_period_end') or cancel_at_period_end is not distinct from (p_expect->>'cancel_at_period_end')::boolean)
    and (not (p_expect ? 'pending_plan') or pending_plan is not distinct from (p_expect->>'pending_plan'))
    and (not (p_expect ? 'pending_period') or pending_period is not distinct from (p_expect->>'pending_period'));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'billing_conflict'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── QR lock for Free (0065): helpers, then the four checked Insights functions
-- strip_qr_json: from 0065. The Free view of a stats result: QR counts become 0 and visits via a QR code become plain "link" visits.
-- No rows are dropped and no "qr" label can be built from the result. Works on any depth (sources, tap_sources, recent, options.sources).
create or replace function public.strip_qr_json(j jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare k text; v jsonb; r jsonb;
begin
  if j is null then return null; end if;
  if jsonb_typeof(j) = 'object' then
    r := '{}'::jsonb;
    for k, v in select * from jsonb_each(j) loop
      if k in ('qr', 'qr_views') and jsonb_typeof(v) = 'number' then r := r || jsonb_build_object(k, 0);
      elsif k = 'via' and v = '"qr"'::jsonb then r := r || jsonb_build_object(k, 'link');
      else r := r || jsonb_build_object(k, public.strip_qr_json(v));
      end if;
    end loop;
    return r;
  elsif jsonb_typeof(j) = 'array' then
    return coalesce((select jsonb_agg(public.strip_qr_json(e) order by ord) from jsonb_array_elements(j) with ordinality as t(e, ord)), '[]'::jsonb);
  end if;
  return j;
end $$;

-- qr_locked: from 0065. Free has no QR codes anywhere, so Free gets no QR numbers. Plans off: nobody is locked.
create or replace function public.qr_locked(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.plans_on() and public.plan_of(uid) = 'free'
$$;

-- the four checked Insights functions (from 0065, which added the Free QR lock to 0058's). Only put back when their *_raw twins exist (0058 made them), otherwise Insights would break.
do $reassert$ begin
  if to_regprocedure('public.link_stats_raw(uuid,integer,text)') is not null and to_regprocedure('public.page_stats_raw(uuid,integer,text)') is not null
     and to_regprocedure('public.link_stats_range_raw(uuid,date,date,text,jsonb)') is not null and to_regprocedure('public.page_stats_range_raw(uuid,date,date,text,jsonb)') is not null then
    execute $w$
create or replace function public.link_stats(p_link uuid, p_days integer, p_tz text default 'UTC')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.links where id = p_link and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(p_days, null, p_tz, null, false);
    if public.qr_locked(auth.uid()) then return public.strip_qr_json(public.link_stats_raw(p_link, p_days, p_tz)); end if;
  end if;
  return public.link_stats_raw(p_link, p_days, p_tz);
end $$;
    $w$;
    execute $w$
create or replace function public.page_stats(p_page uuid, p_days integer, p_tz text default 'UTC')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.pages where id = p_page and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(p_days, null, p_tz, null, false);
    if public.qr_locked(auth.uid()) then return public.strip_qr_json(public.page_stats_raw(p_page, p_days, p_tz)); end if;
  end if;
  return public.page_stats_raw(p_page, p_days, p_tz);
end $$;
    $w$;
    execute $w$
create or replace function public.link_stats_range(p_link uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.links where id = p_link and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(null, p_from, p_tz, p_filters, true);
    if public.qr_locked(auth.uid()) then return public.strip_qr_json(public.link_stats_range_raw(p_link, p_from, p_to, p_tz, coalesce(p_filters, '{}'::jsonb) - 'via')); end if;
  end if;
  return public.link_stats_range_raw(p_link, p_from, p_to, p_tz, p_filters);
end $$;
    $w$;
    execute $w$
create or replace function public.page_stats_range(p_page uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.pages where id = p_page and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(null, p_from, p_tz, p_filters, true);
    if public.qr_locked(auth.uid()) then return public.strip_qr_json(public.page_stats_range_raw(p_page, p_from, p_to, p_tz, coalesce(p_filters, '{}'::jsonb) - 'via')); end if;
  end if;
  return public.page_stats_range_raw(p_page, p_from, p_to, p_tz, p_filters);
end $$;
    $w$;
    execute 'revoke all on function public.link_stats(uuid, integer, text) from public, anon';
    execute 'grant execute on function public.link_stats(uuid, integer, text) to authenticated, service_role';
    execute 'revoke all on function public.page_stats(uuid, integer, text) from public, anon';
    execute 'grant execute on function public.page_stats(uuid, integer, text) to authenticated, service_role';
    execute 'revoke all on function public.link_stats_range(uuid, date, date, text, jsonb) from public, anon';
    execute 'grant execute on function public.link_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role';
    execute 'revoke all on function public.page_stats_range(uuid, date, date, text, jsonb) from public, anon';
    execute 'grant execute on function public.page_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role';
  end if;
end $reassert$;

-- ───────────────────────── raw click history policies (0063)
-- One day more than the plan's days, so a viewer's time zone never cuts off the first day. Lifetime totals do not read these rows.
drop policy if exists "read own clicks" on public.clicks;
create policy "read own clicks" on public.clicks for select
  using (exists (select 1 from public.links l where l.id = link_id and l.owner = auth.uid())
         and coalesce(ts >= now() - ((select public.history_days_of(auth.uid())) + 1) * interval '1 day', true));

drop policy if exists "read own views" on public.page_views;
create policy "read own views" on public.page_views for select
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner = auth.uid())
         and coalesce(ts >= now() - ((select public.history_days_of(auth.uid())) + 1) * interval '1 day', true));

-- ───────────────────────── locks (the same as the newest files: only the server may call the helpers)
revoke all on function public.strip_qr_json(jsonb) from public, anon, authenticated;
revoke all on function public.qr_locked(uuid) from public, anon, authenticated;
grant execute on function public.strip_qr_json(jsonb), public.qr_locked(uuid) to service_role;
revoke all on function public.plan_of(uuid) from public, anon, authenticated;
revoke all on function public.plans_on() from public, anon, authenticated;
revoke all on function public.limit_of(text, text) from public, anon, authenticated;
revoke all on function public.font_allowed(text, text) from public, anon, authenticated;
grant execute on function public.plan_of(uuid), public.plans_on(), public.limit_of(text, text), public.font_allowed(text, text) to service_role;
revoke all on function public.owner_tz(uuid) from public, anon, authenticated;
grant execute on function public.owner_tz(uuid) to service_role;
revoke all on function public.stats_guard(int, date, text, jsonb, boolean) from public, anon;
grant execute on function public.stats_guard(int, date, text, jsonb, boolean) to authenticated, service_role;
revoke all on function public.history_days_of(uuid) from public, anon;
grant execute on function public.history_days_of(uuid) to authenticated, service_role;
revoke all on function public.my_lifetime_totals() from public, anon;
grant execute on function public.my_lifetime_totals() to authenticated, service_role;
revoke all on function public.clicks_this_month(uuid) from public, anon;
grant execute on function public.clicks_this_month(uuid) to authenticated, service_role;
revoke all on function public.charge_period(uuid, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.fail_period(uuid, text, jsonb, text, jsonb) from public, anon, authenticated;
grant execute on function public.charge_period(uuid, text, text, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.fail_period(uuid, text, jsonb, text, jsonb) to service_role;
revoke all on function public.window_edge(date, int) from public, anon, authenticated;
revoke all on function public.limit_window(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.count_first_send(uuid, text) from public, anon, authenticated;
revoke all on function public.send_usage_of(uuid, text) from public, anon, authenticated;
grant execute on function public.window_edge(date, int), public.limit_window(uuid, timestamptz), public.count_first_send(uuid, text), public.send_usage_of(uuid, text) to service_role;
revoke all on function public.my_send_usage(text) from public, anon;
grant execute on function public.my_send_usage(text) to authenticated, service_role;
revoke all on public.plan_usage from anon, authenticated;
revoke all on public.app_flags, public.invoice_usage from anon, authenticated;

-- UNDO: there is nothing to undo here; this file only puts the final versions back. To go back to before the plan files, see the UNDO notes at the end of 0056 to 0058.
