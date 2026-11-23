-- 0014 · Analytics for any date range, with filters
--
-- What this adds, in plain words:
--   * link_stats_range and page_stats_range: the same totals as link_stats / page_stats (0012), but for any
--     start and end day (a preset like "30 days", this month, this year, or two dates you pick) and for "all time"
--     (start day left empty). The change against the period before is the same number of days just before it.
--   * Long periods are drawn in weekly or monthly bars (over 93 days: weekly; over 400 days: monthly), so a chart
--     never has hundreds of bars.
--   * Filters that slice every number: country, device, link-or-QR, a tagged link, a site or app, or "direct".
--   * The lists of values you can filter by, taken from the same period.
-- Which periods a plan may look at is decided by the app (and checked again there on every request); these
-- functions only add up what they are asked for, and only for the signed-in owner (row level security).
--
-- Run this after 0012 and 0013, in the Supabase SQL editor. Safe to run again.

-- one place that says whether an event matches the chosen filters
create or replace function public.event_matches(
  p_country text, p_device text, p_via text, p_tag text, p_referrer text, f jsonb
) returns boolean
language sql immutable as $$
  select (f->>'country' is null or p_country = f->>'country')
     and (f->>'device'  is null or p_device  = f->>'device')
     and (f->>'via'     is null or p_via     = f->>'via')
     and (f->>'tag'     is null or p_tag     = f->>'tag')
     and (f->>'referrer' is null or p_referrer = f->>'referrer')
     and (f->>'direct' is distinct from 'true' or (p_tag is null and p_referrer is null and p_via = 'link'))
$$;

-- keep only the filters we understand, trimmed to a sensible size
create or replace function public.clean_filters(p jsonb) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_strip_nulls(jsonb_build_object(
    'country',  nullif(left(p->>'country', 2), ''),
    'device',   case when p->>'device' in ('mobile', 'desktop', 'tablet') then p->>'device' end,
    'via',      case when p->>'via' in ('link', 'qr') then p->>'via' end,
    'tag',      case when p->>'tag' ~ '^[a-z0-9_-]{1,20}$' then p->>'tag' end,
    'referrer', nullif(left(p->>'referrer', 80), ''),
    'direct',   case when p->>'direct' = 'true' then 'true' end
  )), '{}'::jsonb)
$$;

-- ───────────────────────── one short link
create or replace function public.link_stats_range(p_link uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  tz       text := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  today    date := (now() at time zone tz)::date;
  f        jsonb := public.clean_filters(p_filters);
  to_d     date := least(coalesce(p_to, today), today);
  first_d  date;
  from_d   date;
  len      integer;
  prev_to  date;
  prev_from date;
  gran     text;
  lower_d  date;
  res      jsonb;
begin
  if not exists (select 1 from public.links where id = p_link) then return null; end if;
  select min((ts at time zone tz)::date) into first_d from public.clicks where link_id = p_link;
  -- an empty start day means "all time": from the first day that has anything
  from_d := case when p_from is null then coalesce(first_d, to_d) else greatest(p_from, to_d - 3650) end;
  if from_d > to_d then from_d := to_d; end if;
  len := to_d - from_d + 1;
  gran := case when len <= 93 then 'day' when len <= 400 then 'week' else 'month' end;
  if p_from is null then prev_from := null; prev_to := null;
  else prev_to := from_d - 1; prev_from := from_d - len; end if;
  lower_d := least(coalesce(prev_from, from_d), today - 1);

  with c as (
    select ts, (ts at time zone tz) as lts, (ts at time zone tz)::date as ld, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via
    from public.clicks
    where link_id = p_link and ts >= (lower_d::timestamp at time zone tz)
      and public.event_matches(country, device, via, bio_tag, referrer, f)
  ), cur as (
    select *, case gran when 'day' then ld when 'week' then date_trunc('week', ld)::date else date_trunc('month', ld)::date end as bd
    from c where ld >= from_d and ld <= to_d
  )
  select jsonb_build_object(
    'from', from_d, 'to', to_d, 'span', len, 'granularity', gran, 'tz', tz, 'filters', f,
    'all_time', p_from is null,
    'clicks',    (select count(*) from cur),
    'previous',  case when prev_from is null then 0 else (select count(*) from c where ld >= prev_from and ld <= prev_to) end,
    'has_previous', prev_from is not null,
    -- only for a period that ends today; for a past period "today" means nothing
    'today',     case when to_d = today then (select count(*) from c where ld = today) end,
    'yesterday', case when to_d = today then (select count(*) from c where ld = today - 1) end,
    'lifetime',  (select count(*) from public.clicks where link_id = p_link and public.event_matches(country, device, via, bio_tag, referrer, f)),
    'unfiltered',(select count(*) from public.clicks where link_id = p_link and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d),
    'qr',        (select count(*) from cur where via = 'qr'),
    'people',    (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from cur group by ld) x),
    'series', (select jsonb_agg(jsonb_build_object('d', b::date, 'n', coalesce(x.n, 0)) order by b)
               from generate_series(
                 case gran when 'day' then from_d when 'week' then date_trunc('week', from_d)::date else date_trunc('month', from_d)::date end,
                 to_d,
                 case gran when 'day' then interval '1 day' when 'week' then interval '1 week' else interval '1 month' end) b
               left join (select bd, count(*) as n from cur group by bd) x on x.bd = b::date),
    'hours', (select jsonb_agg(coalesce(x.n, 0) order by h) from generate_series(0, 23) h
              left join (select extract(hour from lts)::int as hh, count(*) as n from cur group by 1) x on x.hh = h),
    'weekdays', (select jsonb_agg(coalesce(x.n, 0) order by w) from generate_series(1, 7) w
                 left join (select extract(isodow from lts)::int as ww, count(*) as n from cur group by 1) x on x.ww = w),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('country', country, 'n', n) order by n desc), '[]'::jsonb)
                  from (select country, count(*) as n from cur group by country order by n desc limit 8) x),
    'cities',    (select coalesce(jsonb_agg(jsonb_build_object('city', city, 'country', country, 'n', n) order by n desc), '[]'::jsonb)
                  from (select city, country, count(*) as n from cur group by city, country order by n desc limit 8) x),
    'sources',   (select coalesce(jsonb_agg(jsonb_build_object('tag', bio_tag, 'referrer', referrer, 'via', via, 'n', n) order by n desc), '[]'::jsonb)
                  from (select bio_tag, referrer, via, count(*) as n from cur group by bio_tag, referrer, via order by n desc limit 14) x),
    'devices',   (select coalesce(jsonb_agg(jsonb_build_object('label', device, 'n', n) order by n desc), '[]'::jsonb)
                  from (select device, count(*) as n from cur group by device order by n desc limit 5) x),
    'browsers',  (select coalesce(jsonb_agg(jsonb_build_object('label', browser, 'n', n) order by n desc), '[]'::jsonb)
                  from (select browser, count(*) as n from cur group by browser order by n desc limit 5) x),
    'systems',   (select coalesce(jsonb_agg(jsonb_build_object('label', os, 'n', n) order by n desc), '[]'::jsonb)
                  from (select os, count(*) as n from cur group by os order by n desc limit 5) x),
    'recent',    (select coalesce(jsonb_agg(jsonb_build_object('ts', ts, 'country', country, 'city', city, 'device', device,
                          'tag', bio_tag, 'referrer', referrer, 'via', via) order by ts desc), '[]'::jsonb)
                  from (select * from cur order by ts desc limit 10) x),
    -- what you can filter by: the same period with no filters on
    'options', (select jsonb_build_object(
        'countries', (select coalesce(jsonb_agg(jsonb_build_object('value', country, 'n', n) order by n desc), '[]'::jsonb)
                      from (select country, count(*) as n from public.clicks where link_id = p_link and country is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by country order by n desc limit 12) o),
        'devices',   (select coalesce(jsonb_agg(jsonb_build_object('value', device, 'n', n) order by n desc), '[]'::jsonb)
                      from (select device, count(*) as n from public.clicks where link_id = p_link and device is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by device order by n desc limit 5) o),
        'sources',   (select coalesce(jsonb_agg(jsonb_build_object('tag', bio_tag, 'referrer', referrer, 'via', via, 'n', n) order by n desc), '[]'::jsonb)
                      from (select bio_tag, referrer, via, count(*) as n from public.clicks where link_id = p_link
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by bio_tag, referrer, via order by n desc limit 14) o))
    )
  ) into res;
  return res;
end $$;

-- ───────────────────────── one bio page
create or replace function public.page_stats_range(p_page uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  tz       text := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  today    date := (now() at time zone tz)::date;
  f        jsonb := public.clean_filters(p_filters);
  to_d     date := least(coalesce(p_to, today), today);
  first_d  date;
  from_d   date;
  len      integer;
  prev_to  date;
  prev_from date;
  gran     text;
  lower_d  date;
  res      jsonb;
begin
  if not exists (select 1 from public.pages where id = p_page) then return null; end if;
  select least(
    (select min((ts at time zone tz)::date) from public.page_views where page_id = p_page),
    (select min((c.ts at time zone tz)::date) from public.clicks c where c.link_id in (select link_id from public.blocks where page_id = p_page and link_id is not null))
  ) into first_d;
  from_d := case when p_from is null then coalesce(first_d, to_d) else greatest(p_from, to_d - 3650) end;
  if from_d > to_d then from_d := to_d; end if;
  len := to_d - from_d + 1;
  gran := case when len <= 93 then 'day' when len <= 400 then 'week' else 'month' end;
  if p_from is null then prev_from := null; prev_to := null;
  else prev_to := from_d - 1; prev_from := from_d - len; end if;
  lower_d := least(coalesce(prev_from, from_d), today - 1);

  with card_links as (select link_id from public.blocks where page_id = p_page and link_id is not null),
  v as (
    select ts, (ts at time zone tz) as lts, (ts at time zone tz)::date as ld, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via
    from public.page_views
    where page_id = p_page and ts >= (lower_d::timestamp at time zone tz)
      and public.event_matches(country, device, via, bio_tag, referrer, f)
  ), vc as (
    select *, case gran when 'day' then ld when 'week' then date_trunc('week', ld)::date else date_trunc('month', ld)::date end as bd
    from v where ld >= from_d and ld <= to_d
  ), t as (
    select c.ts, (c.ts at time zone tz) as lts, (c.ts at time zone tz)::date as ld, c.link_id, c.visitor_hash, c.via, c.referrer, c.bio_tag
    from public.clicks c
    where c.link_id in (select link_id from card_links) and c.ts >= (lower_d::timestamp at time zone tz)
      and public.event_matches(c.country, c.device, c.via, c.bio_tag, c.referrer, f)
  ), tc as (
    select *, case gran when 'day' then ld when 'week' then date_trunc('week', ld)::date else date_trunc('month', ld)::date end as bd
    from t where ld >= from_d and ld <= to_d
  )
  select jsonb_build_object(
    'from', from_d, 'to', to_d, 'span', len, 'granularity', gran, 'tz', tz, 'filters', f,
    'all_time', p_from is null,
    'views',          (select count(*) from vc),
    'previous_views', case when prev_from is null then 0 else (select count(*) from v where ld >= prev_from and ld <= prev_to) end,
    'taps',           (select count(*) from tc),
    'previous_taps',  case when prev_from is null then 0 else (select count(*) from t where ld >= prev_from and ld <= prev_to) end,
    'has_previous',   prev_from is not null,
    'today_views',    case when to_d = today then (select count(*) from v where ld = today) end,
    'lifetime_views', (select count(*) from public.page_views where page_id = p_page and public.event_matches(country, device, via, bio_tag, referrer, f)),
    'lifetime_taps',  (select count(*) from public.clicks cl where cl.link_id in (select link_id from card_links) and public.event_matches(cl.country, cl.device, cl.via, cl.bio_tag, cl.referrer, f)),
    'unfiltered_views', (select count(*) from public.page_views where page_id = p_page and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d),
    'qr_views',       (select count(*) from vc where via = 'qr'),
    'people',         (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from vc group by ld) x),
    'tappers',          (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from tc group by ld) x),
    'previous_people',  case when prev_from is null then 0 else (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from v where ld >= prev_from and ld <= prev_to group by ld) x) end,
    'previous_tappers', case when prev_from is null then 0 else (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from t where ld >= prev_from and ld <= prev_to group by ld) x) end,
    'series', (select jsonb_agg(jsonb_build_object('d', b::date, 'views', coalesce(a.n, 0), 'taps', coalesce(bb.n, 0), 'people', coalesce(a.p, 0)) order by b)
               from generate_series(
                 case gran when 'day' then from_d when 'week' then date_trunc('week', from_d)::date else date_trunc('month', from_d)::date end,
                 to_d,
                 case gran when 'day' then interval '1 day' when 'week' then interval '1 week' else interval '1 month' end) b
               left join (select bd, count(*) as n, count(distinct visitor_hash) as p from vc group by bd) a on a.bd = b::date
               left join (select bd, count(*) as n from tc group by bd) bb on bb.bd = b::date),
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
    'tap_sources', (select coalesce(jsonb_agg(jsonb_build_object('tag', bio_tag, 'referrer', referrer, 'via', via, 'n', n) order by n desc), '[]'::jsonb)
                    from (select bio_tag, referrer, via, count(*) as n from tc group by bio_tag, referrer, via order by n desc limit 14) x),
    'options', (select jsonb_build_object(
        'countries', (select coalesce(jsonb_agg(jsonb_build_object('value', country, 'n', n) order by n desc), '[]'::jsonb)
                      from (select country, count(*) as n from public.page_views where page_id = p_page and country is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by country order by n desc limit 12) o),
        'devices',   (select coalesce(jsonb_agg(jsonb_build_object('value', device, 'n', n) order by n desc), '[]'::jsonb)
                      from (select device, count(*) as n from public.page_views where page_id = p_page and device is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by device order by n desc limit 5) o),
        'sources',   (select coalesce(jsonb_agg(jsonb_build_object('tag', bio_tag, 'referrer', referrer, 'via', via, 'n', n) order by n desc), '[]'::jsonb)
                      from (select bio_tag, referrer, via, count(*) as n from public.page_views where page_id = p_page
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by bio_tag, referrer, via order by n desc limit 14) o))
    )
  ) into res;
  return res;
end $$;

revoke all on function public.link_stats_range(uuid, date, date, text, jsonb) from public, anon;
revoke all on function public.page_stats_range(uuid, date, date, text, jsonb) from public, anon;
grant execute on function public.link_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role;
grant execute on function public.page_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role;
revoke all on function public.event_matches(text, text, text, text, text, jsonb) from public, anon;
revoke all on function public.clean_filters(jsonb) from public, anon;
grant execute on function public.event_matches(text, text, text, text, text, jsonb) to authenticated, service_role;
grant execute on function public.clean_filters(jsonb) to authenticated, service_role;
