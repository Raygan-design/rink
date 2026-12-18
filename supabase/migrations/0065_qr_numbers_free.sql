-- 0065 · Free has NO QR numbers: the database lock (the app already hides them with withoutQr).
-- Run after 0064 (normal order 0056 to 0066), with the plan switch OFF like the other plan files, then check (docs/go-live-checklist.md). Safe to run again.
--
-- Free has no QR codes anywhere in Rink, so Free gets no QR insights. Starter and Pro have QR codes and QR scan counts.
-- What this does, only when the switch is on (app_flags.plan_limits) AND the owner is on Free:
--   * link_stats, page_stats, link_stats_range, page_stats_range (the four functions the browser can call with a login):
--     the QR counts ('qr', 'qr_views') come back as 0, and every visit that came via a QR code is reported as a plain link
--     visit. No row is dropped, and no QR source or label can be built from the result. A 'qr' source filter is ignored.
--   * the lifetime totals (my_lifetime_totals) and the click counters hold no QR numbers, so they are unchanged.
-- Starter, Pro, plans off and the server key (service_role) behave exactly as before.
--
-- NOT done here: the raw-table read policies of 0063 (clicks, page_views). A policy can only show or hide a whole row; it
-- cannot report a QR visit as a plain one. Hiding the QR rows would also make Free's own visit counts wrong, so the rows
-- stay readable and the "via" column of an old QR visit is visible to its Free owner (only possible for someone who was
-- on Starter or Pro before and went back to Free). Every number and label the app and the stats functions give is locked.
-- Mirrored into 0064_reassert_plan_functions.sql (the repair file, which can be run again at any time): keep the two in step.

-- ───────────────────────── helpers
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

-- ───────────────────────── the four checked Insights functions (only when their *_raw twins exist, otherwise Insights would break)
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

revoke all on function public.strip_qr_json(jsonb) from public, anon, authenticated;
revoke all on function public.qr_locked(uuid) from public, anon, authenticated;
grant execute on function public.strip_qr_json(jsonb), public.qr_locked(uuid) to service_role;

-- UNDO (not run). Put the four wrappers (link_stats, page_stats, link_stats_range, page_stats_range) back to the versions in 0058, then drop function public.qr_locked(uuid), public.strip_qr_json(jsonb).
