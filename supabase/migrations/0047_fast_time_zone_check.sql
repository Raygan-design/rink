-- Speed: every statistics call checked "is this a real time zone?" by scanning pg_timezone_names (926 rows), which costs
-- about 270 ms EACH TIME on this database. That one check was most of the wait on Link shortener, Home and Insights.
-- safe_tz() asks the database to use the zone instead and falls back to UTC if it refuses: same answer, microseconds.
-- Safe to run more than once.
create or replace function public.safe_tz(p_tz text) returns text
language plpgsql stable set search_path = public as $$
begin
  if p_tz is null or p_tz = '' then return 'UTC'; end if;
  perform now() at time zone p_tz; -- raises if the zone is unknown
  return p_tz;
exception when others then
  return 'UTC';
end $$;
grant execute on function public.safe_tz(text) to anon, authenticated, service_role;

-- Every function that did the slow check now uses safe_tz(). The definitions are read from the database itself and
-- re-created with only that one expression swapped, so nothing else about them (rights, search path, body) changes.
do $$
declare r record; def text; fixed text; n int := 0;
begin
  for r in
    select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%pg_timezone_names%'
  loop
    def := pg_get_functiondef(r.oid);
    fixed := replace(def, 'case when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else ''UTC'' end', 'public.safe_tz(p_tz)');
    if fixed <> def and fixed not like '%pg_timezone_names%' then
      execute fixed; n := n + 1;
    else
      raise notice 'left as it was: %', r.proname;
    end if;
  end loop;
  raise notice 'functions switched to safe_tz: %', n;
end $$;

-- UNDO NOTE (not run): restore the previous public.safe_tz() from its earlier migration in a NEW numbered file. No data is changed here.
