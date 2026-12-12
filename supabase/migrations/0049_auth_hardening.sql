-- Sign-in limits shared by every server, and a tighter wrong-code count.
-- code_attempts (migration 0035) now also holds:
--   * rows with no account (an unknown email, an address): they use a hashed `key` instead of user_id
--   * kind 'rl'  = request limits (log in, reset, sign up ...), kind 'pw' = wrong passwords
-- Only the server (service role) touches any of it.
alter table public.code_attempts alter column user_id drop not null;
alter table public.code_attempts add column if not exists key text;
create index if not exists code_attempts_key_lookup on public.code_attempts (key, kind, at desc);

-- One step that counts and writes down a try, so two requests at the same moment cannot both slip under the limit.
-- Returns the new row's id, or null when this account/key already used all its tries in the window.
create or replace function public.reserve_attempt(p_user uuid, p_key text, p_kind text, p_max int, p_window_seconds int)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  new_id bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(coalesce(p_user::text, p_key, '') || '|' || p_kind, 0));
  if p_user is not null then
    select count(*) into n from public.code_attempts
      where user_id = p_user and kind = p_kind and at >= now() - make_interval(secs => p_window_seconds);
  else
    select count(*) into n from public.code_attempts
      where key = p_key and kind = p_kind and at >= now() - make_interval(secs => p_window_seconds);
  end if;
  if n >= p_max then return null; end if;
  insert into public.code_attempts (user_id, key, kind) values (p_user, p_key, p_kind) returning id into new_id;
  if random() < 0.02 then
    delete from public.code_attempts where at < now() - interval '1 day';
  end if;
  return new_id;
end;
$$;

-- true when the limit is already used up (a try is only written down when it is let through)
create or replace function public.rate_hit(p_key text, p_max int, p_window_seconds int)
returns boolean
language sql
security definer
set search_path = public
as $$
  select public.reserve_attempt(null, p_key, 'rl', p_max, p_window_seconds) is null;
$$;

revoke all on function public.reserve_attempt(uuid, text, text, int, int) from public, anon, authenticated;
revoke all on function public.rate_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.reserve_attempt(uuid, text, text, int, int) to service_role;
grant execute on function public.rate_hit(text, int, int) to service_role;
