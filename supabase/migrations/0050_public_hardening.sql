-- 0050 · Public pages hardening. Run in the Supabase SQL editor after 0048. Safe to run again.
--
--   1. Reports can be about a profile page, a form or an invoice, not only a short link (reports.kind, reports.target).
--   2. A locked link no longer stops EVERY visitor after 120 wrong guesses in an hour (anyone could use that to lock
--      real visitors out). Per-visitor and per-network limits stay; a busy hour now only tightens them, and the server
--      writes a warning (unlock_pressure) so you can see it.
--   3. Forms: a sent form carries a one-time code (submission_id) so pressing Send twice, or a retry after a bad
--      connection, saves one answer. Forms also get a per-network hourly cap (form_sends.net), so changing the
--      browser name no longer gets around the limit.
--   4. The wrong-guess counter for invoice links (miss-limit) lives in the database, so every server shares it.
--   5. The reserved usernames list also holds the routes added since (not-me and friends).

-- ───────────────────────── 1 · reports about pages, forms and invoices
alter table public.reports add column if not exists kind text not null default 'link';
alter table public.reports add column if not exists target text;
do $$ begin
  alter table public.reports add constraint reports_kind_check check (kind in ('link', 'page', 'form', 'invoice'));
exception when duplicate_object then null; end $$;

-- ───────────────────────── 2 · password links: no global lock-out
create or replace function public.unlock_pressure(p_link uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select count(*) >= 120 from public.link_unlock_failures
                   where link_id = p_link and ts > now() - interval '1 hour'), false)
$$;

-- while the link is under heavy guessing (120+ wrong tries in an hour) each visitor and network gets fewer tries,
-- but a person with a few tries left is never shut out by other people's guesses.
create or replace function public.unlock_blocked(p_link uuid, p_visitor text, p_net text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select
      count(*) filter (where visitor = p_visitor and ts > now() - interval '15 minutes')
        >= (case when count(*) >= 120 then 3 else 8 end)
   or count(*) filter (where p_net is not null and net = p_net and ts > now() - interval '15 minutes')
        >= (case when count(*) >= 120 then 8 else 20 end)
   from public.link_unlock_failures where link_id = p_link and ts > now() - interval '1 hour'), false)
$$;
revoke all on function public.unlock_pressure(uuid) from public, anon, authenticated;
revoke all on function public.unlock_blocked(uuid, text, text) from public, anon, authenticated;
grant execute on function public.unlock_pressure(uuid) to service_role;
grant execute on function public.unlock_blocked(uuid, text, text) to service_role;

-- ───────────────────────── 3 · forms: one-time send code and per-network cap
alter table public.form_responses add column if not exists submission_id text;
create unique index if not exists form_responses_submission_idx
  on public.form_responses (form_id, submission_id) where submission_id is not null;
alter table public.form_sends add column if not exists net text;
create index if not exists form_sends_net_idx on public.form_sends (form_id, net, created_at desc);

drop function if exists public.form_gate(uuid, text);
create or replace function public.form_gate(p_form uuid, p_visitor text, p_net text default null)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  f record;
  taken int;
begin
  select status, close_on, max_answers into f from public.forms where id = p_form;
  if not found then return 'missing'; end if;
  if f.status <> 'open' then return 'closed'; end if;
  if f.close_on is not null and now() >= ((f.close_on + 1)::timestamp at time zone 'Africa/Lagos') then return 'closed'; end if;
  if f.max_answers is not null then
    select count(*) into taken from public.form_responses where form_id = p_form;
    if taken >= f.max_answers then return 'closed'; end if;
  end if;
  if p_visitor is not null and p_visitor <> '' then
    if (select count(*) from public.form_sends
        where form_id = p_form and visitor = p_visitor and created_at > now() - interval '1 hour') >= 5 then
      return 'busy';
    end if;
    if (select count(*) from public.form_sends
        where visitor = p_visitor and created_at > now() - interval '1 hour') >= 30 then
      return 'busy';
    end if;
  end if;
  -- the network (the first three parts of an address, or the first half of an IPv6 one) as a second limit
  if p_net is not null and p_net <> '' then
    if (select count(*) from public.form_sends
        where form_id = p_form and net = p_net and created_at > now() - interval '1 hour') >= 15 then
      return 'busy';
    end if;
    if (select count(*) from public.form_sends
        where net = p_net and created_at > now() - interval '1 hour') >= 90 then
      return 'busy';
    end if;
  end if;
  return 'ok';
end $$;

drop function if exists public.form_submit(uuid, text, jsonb);
create or replace function public.form_submit(p_form uuid, p_visitor text, p_answers jsonb, p_submission text default null, p_net text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  gate text;
  new_id uuid;
  recent int;
  total int;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'bad_answers';
  end if;
  perform 1 from public.forms where id = p_form for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;

  -- the same send repeated (double tap, retry): say it is saved, keep one answer
  if p_submission is not null and p_submission <> '' then
    select id into new_id from public.form_responses where form_id = p_form and submission_id = left(p_submission, 64);
    if found then return jsonb_build_object('status', 'ok', 'id', new_id, 'duplicate', true); end if;
  end if;

  gate := public.form_gate(p_form, p_visitor, p_net);
  if gate <> 'ok' then return jsonb_build_object('status', gate); end if;

  insert into public.form_responses (form_id, answers, submission_id)
    values (p_form, p_answers, nullif(left(coalesce(p_submission, ''), 64), '')) returning id into new_id;
  if (p_visitor is not null and p_visitor <> '') or (p_net is not null and p_net <> '') then
    insert into public.form_sends (form_id, visitor, net)
      values (p_form, coalesce(nullif(p_visitor, ''), 'unknown-visitor'), nullif(left(p_net, 40), ''));
  end if;
  delete from public.form_sends where created_at < now() - interval '1 day';

  select count(*) into recent from public.form_responses where form_id = p_form and created_at > now() - interval '1 hour';
  select count(*) into total from public.form_responses where form_id = p_form;
  return jsonb_build_object('status', 'ok', 'id', new_id, 'recent', recent, 'total', total);
end $$;

revoke all on function public.form_gate(uuid, text, text) from public, anon, authenticated;
revoke all on function public.form_submit(uuid, text, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.form_gate(uuid, text, text) to service_role;
grant execute on function public.form_submit(uuid, text, jsonb, text, text) to service_role;

-- ───────────────────────── 4 · wrong-guess counter shared by all servers (invoice links)
create table if not exists public.guess_misses (
  id bigint generated always as identity primary key,
  who text not null,
  ts  timestamptz not null default now()
);
create index if not exists guess_misses_who_idx on public.guess_misses (who, ts desc);
alter table public.guess_misses enable row level security;
revoke all on public.guess_misses from anon, authenticated;

create or replace function public.guess_blocked(p_who text, p_max int default 40) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from public.guess_misses where who = left(p_who, 64) and ts > now() - interval '10 minutes') >= p_max
$$;
create or replace function public.guess_missed(p_who text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.guess_misses (who) values (left(p_who, 64));
  if random() < 0.02 then delete from public.guess_misses where ts < now() - interval '1 hour'; end if;
end $$;
revoke all on function public.guess_blocked(text, int) from public, anon, authenticated;
revoke all on function public.guess_missed(text) from public, anon, authenticated;
grant execute on function public.guess_blocked(text, int) to service_role;
grant execute on function public.guess_missed(text) to service_role;

-- ───────────────────────── 5 · reserved usernames (same list as src/lib/brand.ts)
create or replace function public.pages_username_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  reserved text[] := array['_next', 'about', 'abuse', 'account', 'admin', 'administrator', 'api', 'app', 'apple-icon', 'assets', 'auth', 'billing', 'blog', 'careers', 'cdn', 'check-email', 'contact', 'dashboard', 'demo', 'developers', 'discover', 'docs', 'download', 'downloads', 'email', 'email-logo', 'explore', 'f', 'favicon', 'favicon.ico', 'feedback', 'forgot-password', 'form', 'forms', 'global-error', 'hello', 'help', 'home', 'i', 'icon', 'icon-192', 'icon-512', 'icon.svg', 'illustrations', 'images', 'index', 'info', 'invoice', 'invoices', 'jobs', 'l', 'legal', 'link', 'linkinbio', 'login', 'logout', 'mail', 'manifest', 'manifest.webmanifest', 'me', 'media', 'mod', 'moderator', 'no-reply', 'noreply', 'not-found', 'not-me', 'null', 'official', 'onboarding', 'opengraph-image', 'owner', 'p', 'page', 'pages', 'payments', 'postmaster', 'press', 'pricing', 'privacy', 'public', 'report', 'reset-password', 'rink', 'rink-official', 'rink-support', 'rink-team', 'rinkadmin', 'rinkapp', 'rinkbio', 'rinkhq', 'rinkofficial', 'rinksupport', 'rinkteam', 'robots', 'robots.txt', 'root', 'safety', 'search', 'security', 'settings', 'shorten', 'signout', 'signup', 'sitemap', 'sitemap.xml', 'staff', 'staging', 'static', 'status', 'support', 'system', 'team', 'terms', 'trending', 'trust', 'u', 'undefined', 'upload', 'uploads', 'verified', 'verify', 'webmaster', 'welcome', 'www', 'zuribloom', 'zuribloom-book', 'zuribloom-instagram', 'zuribloom-merch', 'zuribloom-spotify', 'zuribloom-tickets', 'zuribloom-tiktok', 'zuribloom-video', 'zuribloom-whatsapp', 'zuribloom-youtube'];
  browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' or new.username is distinct from old.username then
    if lower(new.username) = any (reserved) and browser then
      raise exception 'username_reserved' using hint = 'That name is reserved.';
    end if;
  end if;
  if tg_op = 'UPDATE' and browser and new.username is not distinct from old.username then
    new.username_changed_at := old.username_changed_at;
  end if;
  if tg_op = 'INSERT' and browser then
    new.username_changed_at := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.pages_username_guard() from public, anon, authenticated;
grant execute on function public.pages_username_guard() to service_role;
