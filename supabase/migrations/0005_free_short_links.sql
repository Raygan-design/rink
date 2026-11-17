-- Free short links from the landing page: anyone can make one without an account.
-- These rows have no owner. Only the server (service role key) ever creates them,
-- and nobody can see them in a dashboard, so they are safe to leave ownerless.

alter table public.links alter column owner drop not null;

-- Who made an ownerless link, as a hash of their address that changes every day.
-- We never store the address itself. It exists only to stop one person flooding us.
alter table public.links add column if not exists maker_hash text;
create index if not exists links_maker_idx on public.links(maker_hash, created_at);

-- Rate limits: by owner for people with an account, by maker_hash for free links.
create or replace function public.guard_links() returns trigger
language plpgsql security definer set search_path = public as $$
declare browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
        plan text; recent int; today int;
begin
  if tg_op = 'INSERT' then
    if new.owner is null then
      -- a free link made from the landing page
      if new.maker_hash is null then raise exception 'anon_link_needs_maker'; end if;
      select count(*) into today from public.links
        where maker_hash = new.maker_hash and owner is null and created_at > now() - interval '1 day';
      if today >= 10 then raise exception 'rate_limit:free_links_day'; end if;
      if new.password_hash is not null or new.expires_at is not null then
        raise exception 'plan_feature:link_protection';
      end if;
      return new;
    end if;
    plan := public.plan_of(new.owner);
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
