-- 0020: links and clicks are never counted against a plan (owner's decision, 2026-12-02).
-- Every plan gets unlimited links, short links, tagged bio links and clicks. Only Smart page rules stay limited.
-- Safe to run more than once.

-- bio links (rinkbio.com/you/ig ...) no longer have a per-plan cap
drop trigger if exists bio_link_limit on public.bio_links;
drop function if exists public.enforce_bio_link_limit();

-- limit_of keeps only the Smart rules limit
create or replace function public.limit_of(p text, what text) returns int
language sql immutable set search_path = public as $$
  select case what
    when 'smart_rules' then case p when 'free' then 1 when 'starter' then 3 else null end
    else null end
$$;
-- same locks as 0009: only the server may call it
revoke execute on function public.limit_of(text,text) from public, anon, authenticated;
grant execute on function public.limit_of(text,text) to service_role;

-- clicks_this_month stays (harmless), but nothing uses it to stop counting any more
