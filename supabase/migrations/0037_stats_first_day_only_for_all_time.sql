-- Insights opened a page's or link's whole history on every load, even for "last 7 days", because the first day was
-- worked out up front from a converted time (which cannot use an index). Now it is worked out only for "all time", from
-- min(ts), which can use the index. Nothing else changes: same functions, same results, same permissions.
-- It edits the two functions where they stand (instead of repeating them in full), and does nothing if already applied.
do $$
declare
  d text;
  old_p text := E'  select least(\n    (select min((ts at time zone tz)::date) from public.page_views where page_id = p_page),\n    (select min((c.ts at time zone tz)::date) from public.clicks c where c.page_id = p_page)\n  ) into first_d;';
  new_p text := E'  if p_from is null then\n    select least(\n      (select (min(ts) at time zone tz)::date from public.page_views where page_id = p_page),\n      (select (min(c.ts) at time zone tz)::date from public.clicks c where c.page_id = p_page)\n    ) into first_d;\n  end if;';
  old_l text := E'  select min((ts at time zone tz)::date) into first_d from public.clicks where link_id = p_link;';
  new_l text := E'  if p_from is null then\n    select (min(ts) at time zone tz)::date into first_d from public.clicks where link_id = p_link;\n  end if;';
begin
  d := pg_get_functiondef('public.page_stats_range(uuid,date,date,text,jsonb)'::regprocedure);
  if position(old_p in d) > 0 then execute replace(d, old_p, new_p); else raise notice 'page_stats_range: nothing to change'; end if;
  d := pg_get_functiondef('public.link_stats_range(uuid,date,date,text,jsonb)'::regprocedure);
  if position(old_l in d) > 0 then execute replace(d, old_l, new_l); else raise notice 'link_stats_range: nothing to change'; end if;
end $$;
