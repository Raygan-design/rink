-- 0063 · Fonts by order, raw click history window, and a few database tidy-ups.
-- Run after 0062. Safe to run more than once. Staging first, then live (together with 0056 to 0062).
-- Everything here sits behind the same switch as 0056 (app_flags.plan_limits): while it is off, nothing new is limited.
--
--   1. FONTS BY ORDER (owner decision, 18 Dec 2026). Free can use the FIRST font only, Starter the first 3, Pro all 6.
--      The order is: space-grotesk, inter, dm-sans, poppins, playfair, fraunces (same as FONT_ORDER in src/lib/font-stacks.ts).
--      It replaces the old "how many different fonts" count from 0058 to 0060. Only a NEW font choice is checked: a font a
--      page or card already has stays (nobody loses what they had). A card that picks the page's own font counts as "follows
--      the page". A missing page font counts as the default font (space-grotesk). A lock per page closes the two-tabs race.
--      The card rules from 0060 are kept exactly: Countdown Starter, Form Pro, Tip jar and WhatsApp free, photo background Starter.
--   2. RAW CLICK HISTORY. Free (7 days) and Starter (90 days) can no longer read raw clicks and page views older than their
--      history straight from the tables. Lifetime totals keep working through analytics_totals (links_overview, my_lifetime_totals).
--   3. stats_guard: no extra day of slack, and "today" is the earlier of UTC and the viewer's time zone.
--   4. The plan helper functions cannot be called from the browser any more; clicks_this_month only answers for yourself.
--
-- NOTE FOR WHOEVER RUNS THIS: guard_page_plan() below is a full copy. It keeps the invoice template rule exactly as in 0058.
-- If a later file (0061, 0062) changed guard_page_plan() or guard_block_plan(), merge that change in here before running.

-- ───────────────────────── 1. fonts
create or replace function public.font_allowed(p text, f text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare idx int; cap int;
begin
  idx := array_position(array['space-grotesk', 'inter', 'dm-sans', 'poppins', 'playfair', 'fraunces'], f);
  if idx is null then return false; end if;           -- not one of our fonts
  cap := public.limit_of(p, 'fonts');                  -- Free 1, Starter 3, Pro null (all) while plans are on
  return cap is null or idx <= cap;
end $$;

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
drop trigger if exists guard_block_plan on public.blocks;
create trigger guard_block_plan before insert or update of kind, data on public.blocks
  for each row execute function public.guard_block_plan();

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
drop trigger if exists guard_page_plan on public.pages;
create trigger guard_page_plan before insert or update of theme, billing on public.pages
  for each row execute function public.guard_page_plan();

-- ───────────────────────── 2. raw click history
-- How many days of raw clicks and page views this person may read: null = all (Pro, or while plans are off).
create or replace function public.history_days_of(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when public.plans_on() then public.limit_of(public.plan_of(uid), 'history_days') else null end
$$;
revoke all on function public.history_days_of(uuid) from public, anon;
grant execute on function public.history_days_of(uuid) to authenticated, service_role;

-- One day more than the plan's days, so a viewer's time zone never cuts off the first day. Lifetime totals do not read these rows.
drop policy if exists "read own clicks" on public.clicks;
create policy "read own clicks" on public.clicks for select
  using (exists (select 1 from public.links l where l.id = link_id and l.owner = auth.uid())
         and coalesce(ts >= now() - ((select public.history_days_of(auth.uid())) + 1) * interval '1 day', true));

drop policy if exists "read own views" on public.page_views;
create policy "read own views" on public.page_views for select
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner = auth.uid())
         and coalesce(ts >= now() - ((select public.history_days_of(auth.uid())) + 1) * interval '1 day', true));

-- All-time totals for the signed-in person (Home asks "has anything ever happened?"). Read from the counters, never from the rows.
create or replace function public.my_lifetime_totals() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'clicks', coalesce((select sum(t.n) from public.analytics_totals t where t.kind = 'link_clicks' and t.subject in (select id from public.links where owner = auth.uid())), 0),
    'views',  coalesce((select sum(t.n) from public.analytics_totals t where t.kind = 'page_views' and t.subject in (select id from public.pages where owner = auth.uid())), 0))
$$;
revoke all on function public.my_lifetime_totals() from public, anon;
grant execute on function public.my_lifetime_totals() to authenticated, service_role;

-- ───────────────────────── 3. stats_guard: exact days, and "today" is the earlier of UTC and the viewer's zone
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
revoke all on function public.stats_guard(int, date, text, jsonb, boolean) from public, anon;
grant execute on function public.stats_guard(int, date, text, jsonb, boolean) to authenticated, service_role;

-- ───────────────────────── 4. helpers only triggers may use; clicks_this_month only for yourself
revoke all on function public.plan_of(uuid) from public, anon, authenticated;
revoke all on function public.plans_on() from public, anon, authenticated;
revoke all on function public.limit_of(text, text) from public, anon, authenticated;
revoke all on function public.font_allowed(text, text) from public, anon, authenticated;
grant execute on function public.plan_of(uuid), public.plans_on(), public.limit_of(text, text), public.font_allowed(text, text) to service_role;

create or replace function public.clicks_this_month(uid uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select case when coalesce(auth.role(), '') = 'service_role' or uid = auth.uid()
    then coalesce((select n from public.click_counters where owner = uid and month = date_trunc('month', now())::date), 0)
    else 0 end
$$;
revoke all on function public.clicks_this_month(uuid) from public, anon;
grant execute on function public.clicks_this_month(uuid) to authenticated, service_role;

-- UNDO (not run). Fonts: run 0060's guard_block_plan() and 0058's guard_page_plan() again, then drop function public.font_allowed(text, text).
--   Click history: recreate the two policies from 0001_init.sql lines 113 and 116 (no time window); drop function public.history_days_of(uuid), public.my_lifetime_totals().
--   stats_guard: run 0058's version again. Helpers: grant execute on plan_of / plans_on / limit_of back only if something really needs it.
