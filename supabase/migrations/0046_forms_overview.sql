-- The Forms list needs, for every form, how many answers it has, how many nobody has opened and when the newest came in.
-- It used to ask three questions per form (3 x the number of forms calls). This answers all of them in one call.
-- Runs as the signed-in owner, so the same row rules as reading the answers apply: only their own forms' answers are counted.
create or replace function public.forms_overview()
returns table (form_id uuid, answers bigint, unread bigint, last_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select r.form_id, count(*)::bigint, (count(*) filter (where r.read_at is null))::bigint, max(r.created_at)
  from public.form_responses r
  group by r.form_id;
$$;
revoke all on function public.forms_overview() from public, anon;
grant execute on function public.forms_overview() to authenticated;

-- UNDO NOTE (not run): drop function public.forms_overview(); in a NEW numbered migration. No data is changed here.
