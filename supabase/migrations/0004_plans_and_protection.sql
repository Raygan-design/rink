-- rink · plans, limits and short-link protection
-- Limits live in the database so they cannot be skipped by calling the API directly.
-- Keep the numbers in sync with src/lib/plan-limits.ts and src/lib/plans.ts.

-- ───────────────────────── accounts: one row per user, holds the plan
create table if not exists public.accounts (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  plan       text not null default 'free' check (plan in ('free','starter','pro','studio')),
  created_at timestamptz not null default now()
);
alter table public.accounts enable row level security;
drop policy if exists "read own account" on public.accounts;
create policy "read own account" on public.accounts for select using (user_id = auth.uid());
-- No insert/update policy: only the server (service role) and the triggers below can change a plan.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.accounts (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.accounts (user_id) select id from auth.users on conflict do nothing;

create or replace function public.plan_of(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select plan from public.accounts where user_id = uid), 'free')
$$;

-- null means no limit
create or replace function public.limit_of(p text, what text) returns int
language sql immutable as $$
  select case what
    when 'bio_links'   then case p when 'free' then 3 when 'starter' then 10 else null end
    when 'smart_rules' then case p when 'free' then 1 when 'starter' then 3 else null end
    else null end
$$;

-- tracked clicks this calendar month across all of a user's links
create or replace function public.clicks_this_month(uid uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from public.clicks c join public.links l on l.id = c.link_id
  where l.owner = uid and c.ts >= date_trunc('month', now())
$$;

-- ───────────────────────── bio links: plan limit
create or replace function public.enforce_bio_link_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid; lim int; n int;
begin
  select owner into uid from public.pages where id = new.page_id;
  lim := public.limit_of(public.plan_of(uid), 'bio_links');
  if lim is not null then
    select count(*) into n from public.bio_links where page_id = new.page_id;
    if n >= lim then raise exception 'plan_limit:bio_links:%', lim; end if;
  end if;
  return new;
end $$;
drop trigger if exists bio_link_limit on public.bio_links;
create trigger bio_link_limit before insert on public.bio_links
  for each row execute function public.enforce_bio_link_limit();

-- ───────────────────────── smart page rules: plan limit
create or replace function public.enforce_smart_rule_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  lim := public.limit_of(public.plan_of(new.owner), 'smart_rules');
  n := jsonb_array_length(coalesce(new.smart_rules, '[]'::jsonb));
  if lim is not null and n > lim and n > jsonb_array_length(coalesce(old.smart_rules, '[]'::jsonb)) then
    raise exception 'plan_limit:smart_rules:%', lim;
  end if;
  return new;
end $$;
drop trigger if exists smart_rule_limit on public.pages;
create trigger smart_rule_limit before update of smart_rules on public.pages
  for each row execute function public.enforce_smart_rule_limit();

-- ───────────────────────── short links: protection and plan features
alter table public.links add column if not exists locked boolean not null default false;
alter table public.links add column if not exists disabled_reason text;

create or replace function public.guard_links() returns trigger
language plpgsql security definer set search_path = public as $$
declare browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
        plan text; recent int; today int;
begin
  if tg_op = 'INSERT' then
    plan := public.plan_of(new.owner);
    -- rate limit on creating links
    select count(*) into recent from public.links where owner = new.owner and created_at > now() - interval '1 hour';
    if recent >= 60 then raise exception 'rate_limit:links_hour'; end if;
    select count(*) into today from public.links where owner = new.owner and created_at > now() - interval '1 day';
    if today >= 300 then raise exception 'rate_limit:links_day'; end if;
    if browser then new.locked := false; new.disabled_reason := null; end if;
  else
    plan := public.plan_of(new.owner);
    if browser and (new.locked is distinct from old.locked or new.disabled_reason is distinct from old.disabled_reason) then
      raise exception 'link_locked';
    end if;
    if browser and old.locked and new.active then raise exception 'link_locked'; end if;
  end if;
  -- password and expiry are paid features
  if plan = 'free' and browser then
    if new.password_hash is not null and (tg_op = 'INSERT' or new.password_hash is distinct from old.password_hash) then
      raise exception 'plan_feature:link_protection';
    end if;
    if new.expires_at is not null and (tg_op = 'INSERT' or new.expires_at is distinct from old.expires_at) then
      raise exception 'plan_feature:link_protection';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_links on public.links;
create trigger guard_links before insert or update on public.links
  for each row execute function public.guard_links();

-- ───────────────────────── abuse reports and blocked domains (server only)
create table if not exists public.reports (
  id            bigint generated always as identity primary key,
  link_id       uuid references public.links(id) on delete set null,
  slug          text not null,
  reason        text not null,
  details       text not null default '',
  contact       text,
  reporter_hash text not null,
  created_at    timestamptz not null default now()
);
create index if not exists reports_link_idx on public.reports(link_id, created_at desc);
create index if not exists reports_reporter_idx on public.reports(reporter_hash, created_at desc);
alter table public.reports enable row level security;   -- no policies: service role only

create table if not exists public.blocked_domains (
  domain     text primary key,
  reason     text not null default '',
  created_at timestamptz not null default now()
);
alter table public.blocked_domains enable row level security;   -- no policies: service role only
