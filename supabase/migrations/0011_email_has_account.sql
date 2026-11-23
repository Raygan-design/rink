-- "Forgot password" tells people when no account uses the email they typed, so they can fix a typo
-- instead of waiting for an email that will never come. Only the server (service role) may ask.
create or replace function public.email_has_account(p_email text)
returns boolean
language sql
stable
security definer
set search_path = auth, public
as $$
  select exists (select 1 from auth.users where lower(email) = lower(p_email) and deleted_at is null);
$$;

revoke all on function public.email_has_account(text) from public, anon, authenticated;
grant execute on function public.email_has_account(text) to service_role;
