-- ═══ RUN ONCE, IN ORDER (0056 to 0064), NEVER ALONE ═══
-- Do not re-run this file on its own. It re-creates functions (limit_of, guard_block_plan, enforce_invoice_limit,
-- the answers trigger, ...) as they were at this step, so running it alone after a newer file silently puts OLD versions
-- back. The only file that is safe to run again at any time is 0064_reassert_plan_functions.sql (it restores the final
-- versions). Order and checks: docs/go-live-checklist.md and supabase/migrations/README.md.
-- 0058 · Plan loopholes: close every way a signed-in person could skip a plan limit by calling the database directly.
-- Run after 0057. Safe to run more than once. Staging first, then live.
--
-- The app already checks plans on the server. A signed-in owner can ALSO talk to the database straight from the
-- browser (their own login key), so every rule below is checked in the database too. Nothing here deletes or hides
-- anything: only NEW things are blocked. Everything is behind the same switch as 0056 (app_flags.plan_limits):
-- while it is off, nothing new is limited, except the few rules that were already always on.
--
-- What this adds:
--   1. Page cards: Countdown and WhatsApp need Starter, Tip jar and Form need Pro (add, duplicate, undo-delete, change of kind).
--   2. Photo page background: Starter and up.
--   3. Fonts: how many different fonts one page uses (Free 1, Starter 3, Pro any), for the page font and each card's own font.
--   4. Smart page rules: counted by rules that are switched ON and not paused (switching one on, or taking the
--      "paused" mark off, used to slip past the old count). Wrong-shaped rules are refused.
--   5. Saved invoice templates: Free 0, Starter 1, Pro any (they live in pages.billing).
--   6. Insights history and filters: the four stats functions now check the plan's history and that Free uses no filters.
--   7. Nobody can change their own invoice's "created" date (the monthly invoice count).
--   8. Turning the plan switch on (or off) re-applies every account's plan, so Smart rules over the limit are paused at once.
--   9. The billing tables and the switch can never be written from the browser, whatever policy exists.

-- ───────────────────────── helpers
create or replace function public.rank_of(p text) returns int
language sql immutable as $$ select case p when 'free' then 0 when 'starter' then 1 else 2 end $$;

-- same numbers as 0057, plus: templates, history_days, fonts. null means no limit.
create or replace function public.limit_of(p text, what text) returns int
language sql stable security definer set search_path = public as $$
  select case what
    when 'bio_links'      then case p when 'free' then 3 when 'starter' then 10 else null end
    when 'smart_rules'    then case when public.plans_on()
                                 then case p when 'pro' then null when 'studio' then null else 0 end
                                 else case p when 'free' then 1 when 'starter' then 3 else null end end
    when 'invoices_month' then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    when 'forms'          then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 4 else null end end
    when 'clients'        then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 10 else null end end
    when 'templates'      then case when not public.plans_on() then null else case p when 'free' then 0 when 'starter' then 1 else null end end
    when 'fonts'          then case when not public.plans_on() then null else case p when 'free' then 1 when 'starter' then 3 else null end end
    when 'history_days'   then case when public.plans_on()
                                 then case p when 'free' then 7 when 'starter' then 90 else null end
                                 else case p when 'free' then 7 when 'starter' then 30 else null end end
    else null end
$$;

-- ───────────────────────── 1 + 3. cards and fonts on a card (blocks)
create or replace function public.guard_block_plan() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid; pf text; plan text; need int; cap int; before_n int; after_n int; nf text; of2 text := null; kind_changed boolean := true;
begin
  if coalesce(auth.role(), '') = 'service_role' or not public.plans_on() then return new; end if;
  if tg_op = 'UPDATE' then of2 := nullif(old.data->>'font', ''); kind_changed := new.kind is distinct from old.kind; end if;
  select owner, theme->>'font' into uid, pf from public.pages where id = new.page_id;
  plan := public.plan_of(uid);
  -- cards: only when a card is added or changes kind (a card already on the page stays)
  if kind_changed then
    need := case new.kind when 'countdown' then 1 when 'whatsapp' then 1 when 'tip' then 2 when 'form' then 2 else 0 end;
    if need > public.rank_of(plan) then raise exception 'plan_feature:card:%', new.kind; end if;
  end if;
  -- fonts: refused only when the page ends up over the plan's number AND uses more different fonts than before
  cap := public.limit_of(plan, 'fonts');
  nf := nullif(new.data->>'font', '');
  if cap is not null and nf is not null and nf is distinct from of2 then
    select count(*) into before_n from (
      select pf as f union select nullif(b.data->>'font', '') from public.blocks b where b.page_id = new.page_id
    ) x where f is not null;
    select count(*) into after_n from (
      select pf as f union select nullif(b.data->>'font', '') from public.blocks b where b.page_id = new.page_id and b.id <> new.id union select nf
    ) x where f is not null;
    if after_n > cap and after_n > before_n then raise exception 'plan_feature:fonts'; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_block_plan on public.blocks;
create trigger guard_block_plan before insert or update of kind, data on public.blocks
  for each row execute function public.guard_block_plan();

-- ───────────────────────── 2 + 3 + 5. page look and invoice templates (pages)
create or replace function public.guard_page_plan() returns trigger
language plpgsql security definer set search_path = public as $$
declare plan text; cap int; lim int; before_n int; after_n int; nf text; of_ text := null; ob text := null;
        n_new int := 0; n_old int := 0; t_new jsonb; t_old jsonb; theme_changed boolean := true; billing_changed boolean := true;
begin
  if coalesce(auth.role(), '') = 'service_role' or not public.plans_on() then return new; end if;
  plan := public.plan_of(new.owner);
  if tg_op = 'UPDATE' then
    of_ := nullif(old.theme->>'font', ''); ob := old.theme->>'bgMode';
    theme_changed := new.theme is distinct from old.theme; billing_changed := new.billing is distinct from old.billing;
  end if;
  if theme_changed then
    -- photo background
    if new.theme->>'bgMode' = 'image' and ob is distinct from 'image' and plan = 'free' then raise exception 'plan_feature:background_photo'; end if;
    -- page font
    cap := public.limit_of(plan, 'fonts');
    nf := nullif(new.theme->>'font', '');
    if cap is not null and nf is not null and nf is distinct from of_ then
      select count(*) into before_n from (select of_ as f union select nullif(b.data->>'font', '') from public.blocks b where b.page_id = new.id) x where f is not null;
      select count(*) into after_n  from (select nf  as f union select nullif(b.data->>'font', '') from public.blocks b where b.page_id = new.id) x where f is not null;
      if after_n > cap and after_n > before_n then raise exception 'plan_feature:fonts'; end if;
    end if;
  end if;
  -- saved invoice templates
  if billing_changed then
    t_new := new.billing->'templates';
    if jsonb_typeof(t_new) = 'array' then n_new := jsonb_array_length(t_new); end if;
    if tg_op = 'UPDATE' then t_old := old.billing->'templates'; if jsonb_typeof(t_old) = 'array' then n_old := jsonb_array_length(t_old); end if; end if;
    lim := public.limit_of(plan, 'templates');
    if lim is not null and n_new > lim and n_new > n_old then raise exception 'plan_limit:templates:%', lim; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_page_plan on public.pages;
create trigger guard_page_plan before insert or update of theme, billing on public.pages
  for each row execute function public.guard_page_plan();

-- ───────────────────────── 4. Smart page rules
-- A rule is "working" when it is switched on and not paused by the plan. The rule on a page can only grow past the plan's
-- number when no more are working than before. The shape is checked too: the public page reads "enabled" as true/false.
create or replace function public.working_rules(r jsonb) returns int
language sql immutable as $$
  select count(*)::int from jsonb_array_elements(case when jsonb_typeof(r) = 'array' then r else '[]'::jsonb end) e
  where e->'enabled' = 'true'::jsonb and coalesce(e->'paused_by_plan', 'false'::jsonb) in ('false'::jsonb, 'null'::jsonb)
$$;
create or replace function public.rules_shape_ok(r jsonb) returns boolean
language sql immutable as $$
  select r is null or jsonb_typeof(r) <> 'array' or not exists (
    select 1 from jsonb_array_elements(r) e
    where jsonb_typeof(e) <> 'object' or jsonb_typeof(e->'enabled') is distinct from 'boolean'
       or (e->'paused_by_plan' is not null and jsonb_typeof(e->'paused_by_plan') not in ('boolean', 'null')))
$$;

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
drop trigger if exists smart_rule_limit on public.pages;
create trigger smart_rule_limit before insert or update of smart_rules on public.pages
  for each row execute function public.enforce_smart_rule_limit();

-- ───────────────────────── 8. switching the plan switch re-applies every plan (pauses Smart rules over the limit right away)
create or replace function public.reapply_plans_on_flag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.key = 'plan_limits' and (tg_op = 'INSERT' or new.on_ is distinct from old.on_) then
    perform public.apply_plan(a.user_id, a.plan) from public.accounts a;
  end if;
  return new;
end $$;
drop trigger if exists reapply_plans_on_flag on public.app_flags;
create trigger reapply_plans_on_flag after insert or update on public.app_flags
  for each row execute function public.reapply_plans_on_flag();

-- ───────────────────────── 7. the monthly invoice count cannot be moved by editing the created date
create or replace function public.guard_invoice_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') and new.created_at is distinct from old.created_at then new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists guard_invoice_created on public.invoices;
create trigger guard_invoice_created before update of created_at on public.invoices
  for each row execute function public.guard_invoice_created();

-- ───────────────────────── 9. money and plan tables: read-only from the browser, whatever policies say
revoke insert, update, delete, truncate on public.accounts, public.subscriptions, public.payments, public.payment_methods from anon, authenticated;
revoke all on public.app_flags, public.invoice_usage from anon, authenticated;

-- ───────────────────────── 6. Insights: history and filters are checked in the database
-- The four stats functions were "security invoker" and took any days or dates. They are renamed to *_raw (only the
-- server's service key may call them) and replaced by checked versions with the same names and the same answers.
do $$
begin
  if to_regprocedure('public.link_stats_raw(uuid,integer,text)') is null and to_regprocedure('public.link_stats(uuid,integer,text)') is not null then
    alter function public.link_stats(uuid, integer, text) rename to link_stats_raw;
  end if;
  if to_regprocedure('public.page_stats_raw(uuid,integer,text)') is null and to_regprocedure('public.page_stats(uuid,integer,text)') is not null then
    alter function public.page_stats(uuid, integer, text) rename to page_stats_raw;
  end if;
  if to_regprocedure('public.link_stats_range_raw(uuid,date,date,text,jsonb)') is null and to_regprocedure('public.link_stats_range(uuid,date,date,text,jsonb)') is not null then
    alter function public.link_stats_range(uuid, date, date, text, jsonb) rename to link_stats_range_raw;
  end if;
  if to_regprocedure('public.page_stats_range_raw(uuid,date,date,text,jsonb)') is null and to_regprocedure('public.page_stats_range(uuid,date,date,text,jsonb)') is not null then
    alter function public.page_stats_range(uuid, date, date, text, jsonb) rename to page_stats_range_raw;
  end if;
end $$;

revoke all on function public.link_stats_raw(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.page_stats_raw(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.link_stats_range_raw(uuid, date, date, text, jsonb) from public, anon, authenticated;
revoke all on function public.page_stats_range_raw(uuid, date, date, text, jsonb) from public, anon, authenticated;
grant execute on function public.link_stats_raw(uuid, integer, text) to service_role;
grant execute on function public.page_stats_raw(uuid, integer, text) to service_role;
grant execute on function public.link_stats_range_raw(uuid, date, date, text, jsonb) to service_role;
grant execute on function public.page_stats_range_raw(uuid, date, date, text, jsonb) to service_role;

-- one check for all four: how far back, and no filters on Free
create or replace function public.stats_guard(p_days int, p_from date, p_tz text, p_filters jsonb, p_is_range boolean) returns void
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); plan text; hist int; today date; d int;
begin
  plan := public.plan_of(uid);
  hist := public.limit_of(plan, 'history_days');
  if hist is not null then
    if p_is_range then
      if p_from is null then raise exception 'plan_limit:history:%', hist; end if;
      today := (now() at time zone public.safe_tz(p_tz))::date;
      if (today - p_from + 1) > hist + 1 then raise exception 'plan_limit:history:%', hist; end if;
    else
      d := case when p_days in (7, 30, 90) then p_days else 7 end;
      if d > hist then raise exception 'plan_limit:history:%', hist; end if;
    end if;
  end if;
  if p_is_range and public.plans_on() and plan = 'free' and coalesce(public.clean_filters2(p_filters), '{}'::jsonb) <> '{}'::jsonb then
    raise exception 'plan_feature:filters';
  end if;
end $$;
revoke all on function public.stats_guard(int, date, text, jsonb, boolean) from public, anon;
grant execute on function public.stats_guard(int, date, text, jsonb, boolean) to authenticated, service_role;

create or replace function public.link_stats(p_link uuid, p_days integer, p_tz text default 'UTC')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.links where id = p_link and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(p_days, null, p_tz, null, false);
  end if;
  return public.link_stats_raw(p_link, p_days, p_tz);
end $$;

create or replace function public.page_stats(p_page uuid, p_days integer, p_tz text default 'UTC')
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.pages where id = p_page and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(p_days, null, p_tz, null, false);
  end if;
  return public.page_stats_raw(p_page, p_days, p_tz);
end $$;

create or replace function public.link_stats_range(p_link uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.links where id = p_link and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(null, p_from, p_tz, p_filters, true);
  end if;
  return public.link_stats_range_raw(p_link, p_from, p_to, p_tz, p_filters);
end $$;

create or replace function public.page_stats_range(p_page uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if auth.uid() is null or not exists (select 1 from public.pages where id = p_page and owner = auth.uid()) then return null; end if;
    perform public.stats_guard(null, p_from, p_tz, p_filters, true);
  end if;
  return public.page_stats_range_raw(p_page, p_from, p_to, p_tz, p_filters);
end $$;

revoke all on function public.link_stats(uuid, integer, text) from public, anon;
revoke all on function public.page_stats(uuid, integer, text) from public, anon;
revoke all on function public.link_stats_range(uuid, date, date, text, jsonb) from public, anon;
revoke all on function public.page_stats_range(uuid, date, date, text, jsonb) from public, anon;
grant execute on function public.link_stats(uuid, integer, text) to authenticated, service_role;
grant execute on function public.page_stats(uuid, integer, text) to authenticated, service_role;
grant execute on function public.link_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role;
grant execute on function public.page_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role;

-- NOT done here (needs the owner's decision, see the report): the raw click and page view rows are still readable by their owner
-- for all time through their own login, because Links and Cards show all-time click totals from them.

-- UNDO (not run). To go back to the state after 0057 (undo 0059 and 0060 first, they replace guard_block_plan):
--   drop trigger if exists smart_rule_limit on public.pages;   -- first: it uses the functions below
--   drop trigger if exists guard_block_plan on public.blocks;  drop function if exists public.guard_block_plan();
--   drop trigger if exists guard_page_plan on public.pages;    drop function if exists public.guard_page_plan();
--   drop trigger if exists guard_invoice_created on public.invoices; drop function if exists public.guard_invoice_created();
--   drop trigger if exists reapply_plans_on_flag on public.app_flags; drop function if exists public.reapply_plans_on_flag();
--   -- smart rules: re-create enforce_smart_rule_limit() from 0004 (and the trigger "before update of smart_rules");
--   drop function if exists public.working_rules(jsonb); drop function if exists public.rules_shape_ok(jsonb);
--   -- stats: drop function public.page_stats_range(uuid,date,date,text,jsonb); ... for the four, then
--   --   alter function public.page_stats_range_raw(uuid,date,date,text,jsonb) rename to page_stats_range;  (same for the other three)
--   --   grant execute on each renamed function to authenticated, service_role;  drop function public.stats_guard(int,date,text,jsonb,boolean);
--   -- limit_of: re-create from 0057 (the new cases templates, fonts, history_days simply stop being used).
--   -- grants: grant insert, update, delete on the billing tables to authenticated only if you really need to (you should not).
