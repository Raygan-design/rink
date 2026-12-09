-- A link name (rinkbio.com/ayo) used to be free for anyone the moment its owner changed it, so a stranger could take
-- over the old name's visitors and saved links. Now an old name is kept for its previous owner for 90 days.
-- The database enforces it (a trigger on pages), so it cannot be skipped by calling Supabase directly.
create table if not exists public.retired_usernames (
  username   text primary key,
  owner      uuid not null,
  retired_at timestamptz not null default now()
);
alter table public.retired_usernames enable row level security;
revoke all on public.retired_usernames from anon, authenticated;

create or replace function public.pages_retire_username()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.username is distinct from old.username then
    insert into public.retired_usernames (username, owner, retired_at) values (old.username, old.owner, now())
      on conflict (username) do update set owner = excluded.owner, retired_at = excluded.retired_at;
  end if;
  if tg_op = 'INSERT' or new.username is distinct from old.username then
    if exists (select 1 from public.retired_usernames r
               where r.username = new.username and r.owner <> new.owner and r.retired_at > now() - interval '90 days') then
      raise exception 'username_reserved';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists pages_retire_username on public.pages;
create trigger pages_retire_username before insert or update of username on public.pages
  for each row execute function public.pages_retire_username();
