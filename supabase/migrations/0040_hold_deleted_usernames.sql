-- A link name is now also held for 7 days after an account is deleted for good (after the 14-day wait), so nobody can
-- grab it while people still have the old link. A name given up by changing the link is still held 22 days (0039 made it 90): the 21-day wait before a link can be changed again, plus one day so the old owner can take it back first.
-- Each held name now carries its own end date (held_until). Nobody can claim a held name, except the account that
-- gave it up (only possible after a change of link: a deleted account is gone, so its name waits for everyone).
alter table public.retired_usernames add column if not exists held_until timestamptz;
update public.retired_usernames set held_until = retired_at + interval '22 days' where held_until is null;
alter table public.retired_usernames alter column held_until set not null;

create or replace function public.pages_retire_username()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.retired_usernames (username, owner, retired_at, held_until)
      values (old.username, old.owner, now(), now() + interval '7 days')
      on conflict (username) do update set owner = excluded.owner, retired_at = excluded.retired_at, held_until = excluded.held_until;
    return old;
  end if;
  if tg_op = 'UPDATE' and new.username is distinct from old.username then
    insert into public.retired_usernames (username, owner, retired_at, held_until)
      values (old.username, old.owner, now(), now() + interval '22 days')
      on conflict (username) do update set owner = excluded.owner, retired_at = excluded.retired_at, held_until = excluded.held_until;
  end if;
  if tg_op = 'INSERT' or new.username is distinct from old.username then
    if exists (select 1 from public.retired_usernames r
               where r.username = new.username and r.owner <> new.owner and r.held_until > now()) then
      raise exception 'username_reserved';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists pages_retire_username on public.pages;
create trigger pages_retire_username before insert or update of username or delete on public.pages
  for each row execute function public.pages_retire_username();

-- UNDO NOTE (not run): the new "held_until" column and the retire-username trigger can be dropped with a NEW numbered migration
-- (alter table public.retired_usernames drop column held_until; restore the older pages_retire_username() from 0039). Never edit this file once applied; restore from a backup if data was lost.
