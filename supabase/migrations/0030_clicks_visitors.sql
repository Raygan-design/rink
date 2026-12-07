-- 0030 · Fairer click counting on shared mobile networks, and a light overview for the Links list.
-- Safe to run more than once (create or replace). Row level security stays on; nothing is dropped.
--
-- THE TRADEOFF (read this before changing the numbers)
-- Many people on one mobile carrier share one public address (carrier-grade NAT). The visitor id used to be
-- address + browser + day, so a whole carrier on the same phone model looked like one person, and the limits
-- (same visitor within 3 s dropped, 300 an hour per visitor, 600 an hour per network) then threw real clicks away.
-- The app now also mixes the browser language into the visitor id (see src/lib/track.ts), which separates many more
-- people without storing anything personal. The limits are relaxed to match:
--   * same visitor id within 1 second is a double tap (was 3 s)
--   * 1000 counted clicks an hour per visitor id on one link (was 300)
--   * 3000 an hour per network on one link (was 600): the separate guard against one address flooding a link
--   * 5000 an hour per link in total: the overall guard, whatever the ids look like (new)
-- The cost: a determined person can add up to 5000 clicks an hour to their own link instead of 600. Clicks are never
-- charged for and the owner testing their own link is not counted, so a flood only inflates a number the owner sees.
-- We prefer that to silently dropping real visitors in Africa, where shared carrier addresses are the norm.

-- ───────────────────────── counting
create or replace function public.record_click(
  p_link uuid, p_country text, p_city text, p_device text, p_browser text, p_os text,
  p_referrer text, p_bio_tag text, p_visitor text, p_via text default 'link', p_net text default null, p_smart text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_page uuid;
begin
  if p_via is null or p_via not in ('link', 'qr') then p_via := 'link'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_link::text || coalesce(p_visitor, ''), 0));
  if p_visitor is not null then
    if exists (select 1 from public.clicks where link_id = p_link and visitor_hash = p_visitor and ts > now() - interval '1 second') then return false; end if;
    if (select count(*) from (select 1 from public.clicks where link_id = p_link and visitor_hash = p_visitor and ts > now() - interval '1 hour' limit 1000) s) >= 1000 then return false; end if;
  end if;
  if p_net is not null and (select count(*) from (select 1 from public.clicks where link_id = p_link and net = p_net and ts > now() - interval '1 hour' limit 3000) s) >= 3000 then return false; end if;
  -- the overall guard (also covers a click with no visitor id at all)
  if (select count(*) from (select 1 from public.clicks where link_id = p_link and ts > now() - interval '1 hour' limit 5000) s) >= 5000 then return false; end if;
  select owner into v_owner from public.links where id = p_link;
  -- a tap on a card of a page: remember whose page, so it stays that page's tap even if the card is removed later
  select page_id into v_page from public.blocks where link_id = p_link order by position limit 1;
  insert into public.clicks (link_id, page_id, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via, net, smart)
  values (p_link, v_page, left(p_country, 2), left(p_city, 80), left(p_device, 12), left(p_browser, 20), left(p_os, 20),
          left(p_referrer, 80), left(p_bio_tag, 20), left(p_visitor, 40), p_via, left(p_net, 40), left(p_smart, 40));
  insert into public.analytics_totals (subject, kind, n) values (p_link, 'link_clicks', 1)
    on conflict (subject, kind) do update set n = public.analytics_totals.n + 1;
  if p_via = 'qr' then
    insert into public.analytics_totals (subject, kind, n) values (p_link, 'link_qr', 1)
      on conflict (subject, kind) do update set n = public.analytics_totals.n + 1;
  end if;
  if v_page is not null then
    insert into public.analytics_totals (subject, kind, n) values (v_page, 'page_taps', 1)
      on conflict (subject, kind) do update set n = public.analytics_totals.n + 1;
  end if;
  if v_owner is not null then
    insert into public.click_counters (owner, month, n) values (v_owner, date_trunc('month', now())::date, 1)
      on conflict (owner, month) do update set n = public.click_counters.n + 1;
  end if;
  return true;
end $$;

-- ───────────────────────── Links list: totals and the last 7 days for every link of the signed-in person, in one call
-- Reads the running totals (no counting of click rows) and groups only the last week by day, in the viewer's time zone.
-- Runs with the owner's rights to read analytics_totals (which has no policies), but only ever returns the caller's own links.
create or replace function public.links_overview(p_tz text default 'UTC')
returns table (link_id uuid, total bigint, week integer[])
language plpgsql stable security definer set search_path = public as $$
declare
  tz    text := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  today date := (now() at time zone tz)::date;
  since timestamptz := ((today - 6)::timestamp at time zone tz);
begin
  if auth.uid() is null then return; end if;
  return query
    with mine as (select l.id from public.links l where l.owner = auth.uid()),
    days as (
      select c.link_id as lid, (c.ts at time zone tz)::date as d, count(*)::integer as n
      from public.clicks c join mine m on m.id = c.link_id
      where c.ts >= since
      group by 1, 2
    )
    select m.id,
           coalesce((select t.n from public.analytics_totals t where t.subject = m.id and t.kind = 'link_clicks'), 0)::bigint,
           array(select coalesce((select dd.n from days dd where dd.lid = m.id and dd.d = today - 6 + g), 0)::integer
                 from generate_series(0, 6) g order by g)
    from mine m;
end $$;
revoke all on function public.links_overview(text) from public, anon;
grant execute on function public.links_overview(text) to authenticated;
