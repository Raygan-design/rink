-- 0009: tidy what Supabase's Security Advisor warns about.
-- Run this once in the Supabase SQL editor. Nothing in the app depends on it, so it is safe to run any time,
-- and safe to run twice. After it, open Advisors > Security Advisor and press "Rerun linter".

-- 1) Functions the app never calls through the API.
--    These run inside the database (triggers and helpers for them). Until now anyone could also call
--    them through Supabase's public API; now only the database itself and the server can.
--    Two of them also gain a fixed search_path, which the Advisor asks for.
do $$
declare s text;
begin
  foreach s in array array['public.limit_of(text,text)', 'public.pages_username_every_21_days()'] loop
    if to_regprocedure(s) is not null then
      execute format('alter function %s set search_path = public', s);
    end if;
  end loop;

  foreach s in array array[
    'public.handle_new_user()', 'public.plan_of(uuid)', 'public.limit_of(text,text)',
    'public.enforce_bio_link_limit()', 'public.enforce_smart_rule_limit()',
    'public.guard_links()', 'public.guard_invoices()'
  ] loop
    if to_regprocedure(s) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', s);
      execute format('grant execute on function %s to service_role', s);
    end if;
  end loop;

  -- 2) clicks_this_month IS called: by the logged-in dashboard (Settings usage) and by the server.
  --    Visitors who are not logged in no longer can.
  if to_regprocedure('public.clicks_this_month(uuid)') is not null then
    revoke execute on function public.clicks_this_month(uuid) from public, anon;
    grant execute on function public.clicks_this_month(uuid) to authenticated, service_role;
  end if;
end $$;

-- 3) Profile pictures: the files stay public by link (the bucket is public, so pages and invoices still show
--    them), but nobody can list every file in the bucket any more. Each person can only list their own folder.
drop policy if exists "avatars public read" on storage.objects;
drop policy if exists "avatars owner read" on storage.objects;
create policy "avatars owner read" on storage.objects for select
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
