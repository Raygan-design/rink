-- 0015 · Analytics hardening
--
-- What this does, in plain words:
--   1. Card taps stay put. Each click now remembers which page's card it was made on, so removing a card later no
--      longer makes its old taps disappear from your totals.
--   2. Smart pages: each visit and tap remembers which Smart rule (if any) the visitor was shown, so Insights can say
--      how each greeting did.
--   3. More filters: city, browser and system, as well as country, device, where from.
--   4. A visitor "network" id (the address alone, scrambled) so changing the browser name no longer gets past the
--      per-visitor limits: at most 600 counted clicks an hour per network on one link, 1,200 page views.
--   5. Passwords: a locked link now stops accepting guesses for a while after 8 wrong ones from one visitor
--      (20 from one network, 120 in total) within 15 minutes.
--   6. A log of counting failures (tracking_failures), so Insights can warn you when some visits may be missing.
--   7. Counters: the month's click allowance, the all-time totals and the per-link totals are kept as running counters,
--      so they are instant however much data there is (instead of counting every row each time).
--   8. link_stats_range / page_stats_range updated for all of the above.
--
-- Run this after 0012, 0013 and 0014, in the Supabase SQL editor. Safe to run again.

-- ───────────────────────── 1, 2, 4 · new columns
alter table public.clicks     add column if not exists page_id uuid references public.pages(id) on delete set null;
alter table public.clicks     add column if not exists net text;
alter table public.clicks     add column if not exists smart text;
alter table public.page_views add column if not exists net text;
alter table public.page_views add column if not exists smart text;

create index if not exists clicks_page_ts_idx      on public.clicks (page_id, ts desc);
create index if not exists clicks_link_net_idx     on public.clicks (link_id, net, ts desc);
create index if not exists page_views_page_net_idx on public.page_views (page_id, net, ts desc);

-- the clicks made so far on cards: credit them to the page whose card the link is on now
update public.clicks c set page_id = b.page_id
from (select distinct on (link_id) link_id, page_id from public.blocks where link_id is not null order by link_id, position) b
where b.link_id = c.link_id and c.page_id is null;

-- ───────────────────────── 7 · counters
create table if not exists public.analytics_totals (
  subject uuid not null,
  kind    text not null check (kind in ('link_clicks', 'link_qr', 'page_views', 'page_taps')),
  n       bigint not null default 0,
  primary key (subject, kind)
);
create table if not exists public.click_counters (
  owner uuid not null,
  month date not null,
  n     bigint not null default 0,
  primary key (owner, month)
);
alter table public.analytics_totals enable row level security;
alter table public.click_counters   enable row level security;
-- (no policies: only the server functions below read and write them)

insert into public.analytics_totals (subject, kind, n)
select link_id, 'link_clicks', count(*) from public.clicks group by link_id
on conflict (subject, kind) do update set n = excluded.n;
insert into public.analytics_totals (subject, kind, n)
select link_id, 'link_qr', count(*) from public.clicks where via = 'qr' group by link_id
on conflict (subject, kind) do update set n = excluded.n;
insert into public.analytics_totals (subject, kind, n)
select page_id, 'page_views', count(*) from public.page_views group by page_id
on conflict (subject, kind) do update set n = excluded.n;
insert into public.analytics_totals (subject, kind, n)
select page_id, 'page_taps', count(*) from public.clicks where page_id is not null group by page_id
on conflict (subject, kind) do update set n = excluded.n;
insert into public.click_counters (owner, month, n)
select l.owner, date_trunc('month', now())::date, count(*)
from public.clicks c join public.links l on l.id = c.link_id
where c.ts >= date_trunc('month', now()) and l.owner is not null  -- links made on the free shortener have no owner
group by l.owner
on conflict (owner, month) do update set n = excluded.n;

-- this calendar month's tracked clicks for an owner: one lookup
create or replace function public.clicks_this_month(uid uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce((select n from public.click_counters where owner = uid and month = date_trunc('month', now())::date), 0)
$$;

-- ───────────────────────── 6 · counting failures
create table if not exists public.tracking_failures (
  id      bigint generated always as identity primary key,
  ts      timestamptz not null default now(),
  kind    text not null,
  link_id uuid,
  page_id uuid,
  owner   uuid,
  message text
);
create index if not exists tracking_failures_owner_idx on public.tracking_failures (owner, ts desc);
alter table public.tracking_failures enable row level security;
drop policy if exists "read own failures" on public.tracking_failures;
create policy "read own failures" on public.tracking_failures for select using (owner = auth.uid());

create or replace function public.log_tracking_failure(p_kind text, p_link uuid, p_page uuid, p_message text) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if p_link is not null then select owner into o from public.links where id = p_link; end if;
  if o is null and p_page is not null then select owner into o from public.pages where id = p_page; end if;
  insert into public.tracking_failures (kind, link_id, page_id, owner, message) values (left(p_kind, 20), p_link, p_page, o, left(p_message, 300));
  delete from public.tracking_failures where ts < now() - interval '30 days';
end $$;

-- ───────────────────────── 5 · password guesses
create table if not exists public.link_unlock_failures (
  id      bigint generated always as identity primary key,
  link_id uuid not null references public.links(id) on delete cascade,
  visitor text,
  net     text,
  ts      timestamptz not null default now()
);
create index if not exists link_unlock_failures_idx on public.link_unlock_failures (link_id, ts desc);
alter table public.link_unlock_failures enable row level security;

create or replace function public.unlock_blocked(p_link uuid, p_visitor text, p_net text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select
      count(*) filter (where visitor = p_visitor and ts > now() - interval '15 minutes') >= 8
   or count(*) filter (where p_net is not null and net = p_net and ts > now() - interval '15 minutes') >= 20
   or count(*) filter (where ts > now() - interval '1 hour') >= 120
   from public.link_unlock_failures where link_id = p_link and ts > now() - interval '1 hour'), false)
$$;

create or replace function public.unlock_failed(p_link uuid, p_visitor text, p_net text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.link_unlock_failures (link_id, visitor, net) values (p_link, left(p_visitor, 40), left(p_net, 40));
  delete from public.link_unlock_failures where ts < now() - interval '1 day';
end $$;

-- ───────────────────────── 3 · filters
create or replace function public.clean_filters2(p jsonb) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_strip_nulls(public.clean_filters(p) || jsonb_build_object(
    'city',    nullif(left(p->>'city', 80), ''),
    'browser', nullif(left(p->>'browser', 20), ''),
    'os',      nullif(left(p->>'os', 20), '')
  )), '{}'::jsonb)
$$;

create or replace function public.event_ok(
  p_country text, p_city text, p_device text, p_browser text, p_os text, p_via text, p_tag text, p_referrer text, f jsonb
) returns boolean
language sql immutable as $$
  select public.event_matches(p_country, p_device, p_via, p_tag, p_referrer, f)
     and (f->>'city'    is null or p_city    = f->>'city')
     and (f->>'browser' is null or p_browser = f->>'browser')
     and (f->>'os'      is null or p_os      = f->>'os')
$$;

-- ───────────────────────── counting (server only), now with the card's page, the network and the Smart rule
-- the earlier versions (0012, 0013) are replaced: two versions side by side would make a call ambiguous
drop function if exists public.record_click(uuid, text, text, text, text, text, text, text, text, text);
drop function if exists public.record_view(uuid, text, text, text, text, text, text, text, text, text);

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
    if exists (select 1 from public.clicks where link_id = p_link and visitor_hash = p_visitor and ts > now() - interval '3 seconds') then return false; end if;
    if (select count(*) from public.clicks where link_id = p_link and visitor_hash = p_visitor and ts > now() - interval '1 hour') > 299 then return false; end if;
  end if;
  if p_net is not null and (select count(*) from public.clicks where link_id = p_link and net = p_net and ts > now() - interval '1 hour') > 599 then return false; end if;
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

create or replace function public.record_view(
  p_page uuid, p_country text, p_city text, p_device text, p_browser text, p_os text,
  p_referrer text, p_bio_tag text, p_visitor text, p_via text default 'link', p_net text default null, p_smart text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_via is null or p_via not in ('link', 'qr') then p_via := 'link'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_page::text || coalesce(p_visitor, ''), 0));
  if p_visitor is not null then
    if exists (select 1 from public.page_views where page_id = p_page and visitor_hash = p_visitor and ts > now() - interval '10 seconds') then return false; end if;
    if (select count(*) from public.page_views where page_id = p_page and visitor_hash = p_visitor and ts > now() - interval '1 hour') > 599 then return false; end if;
  end if;
  if p_net is not null and (select count(*) from public.page_views where page_id = p_page and net = p_net and ts > now() - interval '1 hour') > 1199 then return false; end if;
  insert into public.page_views (page_id, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via, net, smart)
  values (p_page, left(p_country, 2), left(p_city, 80), left(p_device, 12), left(p_browser, 20), left(p_os, 20),
          left(p_referrer, 80), left(p_bio_tag, 20), left(p_visitor, 40), p_via, left(p_net, 40), left(p_smart, 40));
  insert into public.analytics_totals (subject, kind, n) values (p_page, 'page_views', 1)
    on conflict (subject, kind) do update set n = public.analytics_totals.n + 1;
  return true;
end $$;

-- ───────────────────────── 8 · reporting
-- ───────────────────────── one short link
create or replace function public.link_stats_range(p_link uuid, p_from date, p_to date, p_tz text default 'UTC', p_filters jsonb default '{}'::jsonb)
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
      and public.event_ok(country, city, device, browser, os, via, bio_tag, referrer, f)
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
    -- all-time total: a counter when there is no filter (instant on any size), a scan only when filtered
    'lifetime',  case when f = '{}'::jsonb then coalesce((select n from public.analytics_totals where subject = p_link and kind = 'link_clicks'), (select count(*) from public.clicks where link_id = p_link))
                      else (select count(*) from public.clicks where link_id = p_link and public.event_ok(country, city, device, browser, os, via, bio_tag, referrer, f)) end,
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
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by bio_tag, referrer, via order by n desc limit 14) o),
        'cities',    (select coalesce(jsonb_agg(jsonb_build_object('value', city, 'country', country, 'n', n) order by n desc), '[]'::jsonb)
                      from (select city, min(country) as country, count(*) as n from public.clicks where link_id = p_link and city is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by city order by n desc limit 12) o),
        'browsers',  (select coalesce(jsonb_agg(jsonb_build_object('value', browser, 'n', n) order by n desc), '[]'::jsonb)
                      from (select browser, count(*) as n from public.clicks where link_id = p_link and browser is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by browser order by n desc limit 8) o),
        'systems',   (select coalesce(jsonb_agg(jsonb_build_object('value', os, 'n', n) order by n desc), '[]'::jsonb)
                      from (select os, count(*) as n from public.clicks where link_id = p_link and os is not null
                              and (ts at time zone tz)::date >= from_d and (ts at time zone tz)::date <= to_d group by os order by n desc limit 8) o))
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


-- ───────────────────────── who may call what
revoke all on function public.record_click(uuid, text, text, text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.record_view(uuid, text, text, text, text, text, text, text, text, text, text, text)  from public, anon, authenticated;
grant execute on function public.record_click(uuid, text, text, text, text, text, text, text, text, text, text, text) to service_role;
grant execute on function public.record_view(uuid, text, text, text, text, text, text, text, text, text, text, text)  to service_role;
revoke all on function public.unlock_blocked(uuid, text, text) from public, anon, authenticated;
revoke all on function public.unlock_failed(uuid, text, text)  from public, anon, authenticated;
revoke all on function public.log_tracking_failure(text, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.unlock_blocked(uuid, text, text) to service_role;
grant execute on function public.unlock_failed(uuid, text, text)  to service_role;
grant execute on function public.log_tracking_failure(text, uuid, uuid, text) to service_role;
revoke all on function public.clean_filters2(jsonb) from public, anon;
revoke all on function public.event_ok(text, text, text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.clean_filters2(jsonb) to authenticated, service_role;
grant execute on function public.event_ok(text, text, text, text, text, text, text, text, jsonb) to authenticated, service_role;
revoke all on function public.link_stats_range(uuid, date, date, text, jsonb) from public, anon;
revoke all on function public.page_stats_range(uuid, date, date, text, jsonb) from public, anon;
grant execute on function public.link_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role;
grant execute on function public.page_stats_range(uuid, date, date, text, jsonb) to authenticated, service_role;
revoke all on function public.clicks_this_month(uuid) from public, anon;
grant execute on function public.clicks_this_month(uuid) to authenticated, service_role;
