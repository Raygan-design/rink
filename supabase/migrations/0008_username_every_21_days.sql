-- Your link (username) can be changed once every 21 days.
-- The first change after sign-up is always allowed. The database checks it too,
-- so it can't be skipped by calling Supabase directly.

alter table public.pages add column if not exists username_changed_at timestamptz;

create or replace function public.pages_username_every_21_days()
returns trigger
language plpgsql
as $$
begin
  if new.username is distinct from old.username then
    if old.username_changed_at is not null and old.username_changed_at > now() - interval '21 days' then
      raise exception 'username_cooldown' using
        hint = 'You can change your link again on ' || to_char(old.username_changed_at + interval '21 days', 'DD Mon');
    end if;
    new.username_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists pages_username_every_21_days on public.pages;
create trigger pages_username_every_21_days
  before update of username on public.pages
  for each row execute function public.pages_username_every_21_days();
