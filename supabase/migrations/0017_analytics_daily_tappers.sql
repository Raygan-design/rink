-- People who tapped a card, for each day (or week or month) of the chart.
-- The same page_stats_range as before; the only change is that every item of 'series' now also carries
-- 'tappers': the different people who tapped a card in that bucket (one person counts once per bucket).
-- That lets the daily Tap rate use the same definition as the headline: people who tapped / people who visited.

create or replace function public.page_stats_range(p_page uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  tz       text := case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  today    date := (now() at time zone tz)::date;
  f        jsonb := public.clean_filters2(p_filters);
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
    (select min((c.ts at time zone tz)::date) from public.clicks c where c.page_id = p_page)
  ) into first_d;
  from_d := case when p_from is null then coalesce(first_d, to_d) else greatest(p_from, to_d - 3650) end;
  if from_d > to_d then from_d := to_d; end if;
  len := to_d - from_d + 1;
  gran := case when len <= 93 then 'day' when len <= 400 then 'week' else 'month' end;
  if p_from is null then prev_from := null; prev_to := null;
  else prev_to := from_d - 1; prev_from := from_d - len; end if;
  lower_d := least(coalesce(prev_from, from_d), today - 1);

  with v as (
    select ts, (ts at time zone tz) as lts, (ts at time zone tz)::date as ld, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via, smart
    from public.page_views
    where page_id = p_page and ts >= (lower_d::timestamp at time zone tz)
      and public.event_ok(country, city, device, browser, os, via, bio_tag, referrer, f)
  ), vc as (
    select *, case gran when 'day' then ld when 'week' then date_trunc('week', ld)::date else date_trunc('month', ld)::date end as bd
    from v where ld >= from_d and ld <= to_d
  ), t as (
    select c.ts, (c.ts at time zone tz) as lts, (c.ts at time zone tz)::date as ld, c.link_id, c.visitor_hash, c.via, c.referrer, c.bio_tag, c.smart
    from public.clicks c
    where c.page_id = p_page and c.ts >= (lower_d::timestamp at time zone tz)
      and public.event_ok(c.country, c.city, c.device, c.browser, c.os, c.via, c.bio_tag, c.referrer, f)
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
    'lifetime_views', case when f = '{}'::jsonb then coalesce((select n from public.analytics_totals where subject = p_page and kind = 'page_views'), (select count(*) from public.page_views where page_id = p_page))
                           else (select count(*) from public.page_views where page_id = p_page and public.event_ok(country, city, device, browser, os, via, bio_tag, referrer, f)) end,
    'lifetime_taps',  case when f = '{}'::jsonb then coalesce((select n from public.analytics_totals where subject = p_page and kind = 'page_taps'), (select count(*) from public.clicks where page_id = p_page))
                           else (select count(*) from public.clicks cl where cl.page_id = p_page and public.event_ok(cl.country, cl.city, cl.device, cl.browser, cl.os, cl.via, cl.bio_tag, cl.referrer, f)) end,
    'unfiltered_views', (select count(*) from public.page_views where page_id = p_page and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d),
    'qr_views',       (select count(*) from vc where via = 'qr'),
    'people',         (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from vc group by ld) x),
    'tappers',          (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from tc group by ld) x),
    'previous_people',  case when prev_from is null then 0 else (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from v where ld >= prev_from and ld <= prev_to group by ld) x) end,
    'previous_tappers', case when prev_from is null then 0 else (select coalesce(sum(n), 0) from (select count(distinct visitor_hash) as n from t where ld >= prev_from and ld <= prev_to group by ld) x) end,
    'series', (select jsonb_agg(jsonb_build_object('d', b::date, 'views', coalesce(a.n, 0), 'taps', coalesce(bb.n, 0), 'people', coalesce(a.p, 0), 'tappers', coalesce(bb.p, 0)) order by b)
               from generate_series(
                 case gran when 'day' then from_d when 'week' then date_trunc('week', from_d)::date else date_trunc('month', from_d)::date end,
                 to_d,
                 case gran when 'day' then interval '1 day' when 'week' then interval '1 week' else interval '1 month' end) b
               left join (select bd, count(*) as n, count(distinct visitor_hash) as p from vc group by bd) a on a.bd = b::date
               left join (select bd, count(*) as n, count(distinct visitor_hash) as p from tc group by bd) bb on bb.bd = b::date),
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
    -- Smart page: for each rule that was matched (or none), who saw it and who tapped a card
    'smart', (select coalesce(jsonb_agg(jsonb_build_object('rule', a.s, 'views', a.n, 'people', a.p, 'taps', coalesce(b.n, 0), 'tappers', coalesce(b.p, 0)) order by a.n desc), '[]'::jsonb)
              from (select coalesce(smart, '') as s, count(*) as n, count(distinct visitor_hash) as p from vc group by 1) a
              left join (select coalesce(smart, '') as s, count(*) as n, count(distinct visitor_hash) as p from tc group by 1) b on b.s = a.s),
    'options', (select jsonb_build_object(
        'countries', (select coalesce(jsonb_agg(jsonb_build_object('value', country, 'n', n) order by n desc), '[]'::jsonb)
                      from (select country, count(*) as n from public.page_views where page_id = p_page and country is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by country order by n desc limit 12) o),
        'devices',   (select coalesce(jsonb_agg(jsonb_build_object('value', device, 'n', n) order by n desc), '[]'::jsonb)
                      from (select device, count(*) as n from public.page_views where page_id = p_page and device is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by device order by n desc limit 5) o),
        'sources',   (select coalesce(jsonb_agg(jsonb_build_object('tag', bio_tag, 'referrer', referrer, 'via', via, 'n', n) order by n desc), '[]'::jsonb)
                      from (select bio_tag, referrer, via, count(*) as n from public.page_views where page_id = p_page
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by bio_tag, referrer, via order by n desc limit 14) o),
        'cities',    (select coalesce(jsonb_agg(jsonb_build_object('value', city, 'country', country, 'n', n) order by n desc), '[]'::jsonb)
                      from (select city, min(country) as country, count(*) as n from public.page_views where page_id = p_page and city is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by city order by n desc limit 12) o),
        'browsers',  (select coalesce(jsonb_agg(jsonb_build_object('value', browser, 'n', n) order by n desc), '[]'::jsonb)
                      from (select browser, count(*) as n from public.page_views where page_id = p_page and browser is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by browser order by n desc limit 8) o),
        'systems',   (select coalesce(jsonb_agg(jsonb_build_object('value', os, 'n', n) order by n desc), '[]'::jsonb)
                      from (select os, count(*) as n from public.page_views where page_id = p_page and os is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by os order by n desc limit 8) o))
    )
  ) into res;
  return res;
end $$;

-- who may call it (unchanged)
revoke all on function public.page_stats_range(uuid, date, date, text, jsonb) from public, anon;
grant execute on function public.page_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role;
