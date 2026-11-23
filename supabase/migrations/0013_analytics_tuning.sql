-- 0013 · Analytics tuning
--
--   1. Shared networks: many people on one mobile network look like one visitor (same address, same browser). The
--      limits are loosened so a popular link is not under-counted: a double tap is 3 seconds (was 8), a page
--      refresh 10 seconds (was 30), and one visitor can add 300 clicks / 600 views an hour (was 60 / 120).
--   2. Tap rate is now "people who tapped a card, out of people who visited", not taps per view, so one person
--      tapping three cards no longer counts three times. page_stats gains tappers, previous_people and previous_tappers.
--
-- Run this after 0012, in the Supabase SQL editor. Safe to run again.

-- A click counts once per visitor every 3 seconds (a double tap), and a visitor can add at most 300 an hour to one link.
create or replace function public.record_click(
  p_link uuid, p_country text, p_city text, p_device text, p_browser text, p_os text,
  p_referrer text, p_bio_tag text, p_visitor text, p_via text default 'link'
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_via is null or p_via not in ('link', 'qr') then p_via := 'link'; end if;
  -- one decision at a time per visitor and link, so two taps at the same instant cannot both pass
  perform pg_advisory_xact_lock(hashtextextended(p_link::text || coalesce(p_visitor, ''), 0));
  if p_visitor is not null then
    if exists (select 1 from public.clicks where link_id = p_link and visitor_hash = p_visitor and ts > now() - interval '3 seconds') then
      return false;
    end if;
    if (select count(*) from public.clicks where link_id = p_link and visitor_hash = p_visitor and ts > now() - interval '1 hour') > 299 then
      return false;
    end if;
  end if;
  insert into public.clicks (link_id, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via)
  values (p_link, left(p_country, 2), left(p_city, 80), left(p_device, 12), left(p_browser, 20), left(p_os, 20),
          left(p_referrer, 80), left(p_bio_tag, 20), left(p_visitor, 40), p_via);
  return true;
end $$;

-- A page view counts once per visitor every 10 seconds (a refresh is not a new visit), at most 600 an hour.
create or replace function public.record_view(
  p_page uuid, p_country text, p_city text, p_device text, p_browser text, p_os text,
  p_referrer text, p_bio_tag text, p_visitor text, p_via text default 'link'
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_via is null or p_via not in ('link', 'qr') then p_via := 'link'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_page::text || coalesce(p_visitor, ''), 0));
  if p_visitor is not null then
    if exists (select 1 from public.page_views where page_id = p_page and visitor_hash = p_visitor and ts > now() - interval '10 seconds') then
      return false;
    end if;
    if (select count(*) from public.page_views where page_id = p_page and visitor_hash = p_visitor and ts > now() - interval '1 hour') > 599 then
      return false;
    end if;
  end if;
  insert into public.page_views (page_id, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via)
  values (p_page, left(p_country, 2), left(p_city, 80), left(p_device, 12), left(p_browser, 20), left(p_os, 20),
          left(p_referrer, 80), left(p_bio_tag, 20), left(p_visitor, 40), p_via);
  return true;
end $$;


-- One bio page: its visits, and the taps on the cards that are on it.
create or replace function public.page_stats(p_page uuid, p_days integer, p_tz text default 'UTC')
returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  tz       text := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  d        integer := case when p_days in (7, 30, 90) then p_days else 7 end;
  today    date := (now() at time zone tz)::date;
  start_d  date;
  prev_d   date;
  res      jsonb;
begin
  if not exists (select 1 from public.pages where id = p_page) then return null; end if;
  start_d := today - (d - 1);
  prev_d  := start_d - d;

  with card_links as (select link_id from public.blocks where page_id = p_page and link_id is not null),
  v as (
    select ts, (ts at time zone tz) as lts, (ts at time zone tz)::date as ld, country, city, device, browser, os,
           referrer, bio_tag, visitor_hash, via
    from public.page_views where page_id = p_page and ts >= (prev_d::timestamp at time zone tz)
  ), vc as (select * from v where ld >= start_d and ld <= today),
  t as (
    select c.ts, (c.ts at time zone tz) as lts, (c.ts at time zone tz)::date as ld, c.link_id, c.visitor_hash
    from public.clicks c where c.link_id in (select link_id from card_links) and c.ts >= (prev_d::timestamp at time zone tz)
  ), tc as (select * from t where ld >= start_d and ld <= today)
  select jsonb_build_object(
    'range', d, 'tz', tz,
    'views',         (select count(*) from vc),
    'previous_views',(select count(*) from v where ld < start_d),
    'taps',          (select count(*) from tc),
    'previous_taps', (select count(*) from t where ld < start_d),
    'today_views',   (select count(*) from v where ld = today),
    'lifetime_views',(select count(*) from public.page_views where page_id = p_page),
    'lifetime_taps', (select count(*) from public.clicks where link_id in (select link_id from card_links)),
    'qr_views',      (select count(*) from vc where via = 'qr'),
    'people',        (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from vc group by ld) x),
    -- tap rate = people who tapped a card, out of people who visited (each person once a day)
    'tappers',          (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from tc group by ld) x),
    'previous_people',  (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from v where ld < start_d group by ld) x),
    'previous_tappers', (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from t where ld < start_d group by ld) x),
    'days', (select jsonb_agg(jsonb_build_object('d', g::date, 'views', coalesce(a.n, 0), 'taps', coalesce(b.n, 0),
                      'people', coalesce(a.p, 0)) order by g)
             from generate_series(start_d, today, interval '1 day') g
             left join (select ld, count(*) as n, count(distinct visitor_hash) as p from vc group by ld) a on a.ld = g::date
             left join (select ld, count(*) as n from tc group by ld) b on b.ld = g::date),
    'hours', (select jsonb_agg(coalesce(x.n, 0) order by h) from generate_series(0, 23) h
              left join (select extract(hour from lts)::int as hh, count(*) as n from vc group by 1) x on x.hh = h),
    'weekdays', (select jsonb_agg(coalesce(x.n, 0) order by w) from generate_series(1, 7) w
                 left join (select extract(isodow from lts)::int as ww, count(*) as n from vc group by 1) x on x.ww = w),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('country', country, 'n', n) order by n desc), '[]'::jsonb)
                  from (select country, count(*) as n from vc group by country order by n desc limit 8) x),
    'cities',    (select coalesce(jsonb_agg(jsonb_build_object('city', city, 'country', country, 'n', n) order by n desc), '[]'::jsonb)
                  from (select city, country, count(*) as n from vc group by city, country order by n desc limit 8) x),
    'sources',   (select coalesce(jsonb_agg(jsonb_build_object('tag', bio_tag, 'referrer', referrer, 'via', via, 'n', n) order by n desc), '[]'::jsonb)
                  from (select bio_tag, referrer, via, count(*) as n from vc group by bio_tag, referrer, via order by n desc limit 14) x),
    'devices',   (select coalesce(jsonb_agg(jsonb_build_object('label', device, 'n', n) order by n desc), '[]'::jsonb)
                  from (select device, count(*) as n from vc group by device order by n desc limit 5) x),
    'browsers',  (select coalesce(jsonb_agg(jsonb_build_object('label', browser, 'n', n) order by n desc), '[]'::jsonb)
                  from (select browser, count(*) as n from vc group by browser order by n desc limit 5) x),
    'systems',   (select coalesce(jsonb_agg(jsonb_build_object('label', os, 'n', n) order by n desc), '[]'::jsonb)
                  from (select os, count(*) as n from vc group by os order by n desc limit 5) x),
    'top_cards', (select coalesce(jsonb_agg(jsonb_build_object('link_id', link_id, 'n', n) order by n desc), '[]'::jsonb)
                  from (select link_id, count(*) as n from tc group by link_id order by n desc limit 8) x),
    -- where card taps came from (platform), so "Instagram brings the most taps" is possible
    'tap_sources', (select coalesce(jsonb_agg(jsonb_build_object('tag', tg, 'referrer', rf, 'via', vi, 'n', n) order by n desc), '[]'::jsonb)
                    from (select cl.bio_tag as tg, cl.referrer as rf, cl.via as vi, count(*) as n
                          from public.clicks cl where cl.link_id in (select link_id from card_links)
                            and (cl.ts at time zone tz)::date >= start_d and (cl.ts at time zone tz)::date <= today
                          group by cl.bio_tag, cl.referrer, cl.via order by n desc limit 14) x)
  ) into res;
  return res;
end $$;

