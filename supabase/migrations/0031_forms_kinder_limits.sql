-- 0031 · Forms: kinder visitor limits on shared connections, and a faster tidy-up. Safe to run twice.
-- Phones on one mobile network or one venue's Wi-Fi often look alike (same address, same browser name), so the
-- limits from 0029 (5 an hour per form, 30 an hour in all) turned real guests away. They are now 25 and 100 an hour.
-- The "max answers" lock and the per-minute cap on each form are unchanged.
create index if not exists form_sends_created_idx on public.form_sends(created_at);

create or replace function public.form_gate(p_form uuid, p_visitor text)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  f record;
  taken int;
begin
  select status, close_on, max_answers into f from public.forms where id = p_form;
  if not found then return 'missing'; end if;
  if f.status <> 'open' then return 'closed'; end if;
  -- the close day ends at midnight West Africa time (UTC+1) at the end of that day
  if f.close_on is not null and now() >= ((f.close_on + 1)::timestamp at time zone 'Africa/Lagos') then return 'closed'; end if;
  if f.max_answers is not null then
    select count(*) into taken from public.form_responses where form_id = p_form;
    if taken >= f.max_answers then return 'closed'; end if;
  end if;
  if p_visitor is not null and p_visitor <> '' then
    if (select count(*) from public.form_sends
        where form_id = p_form and visitor = p_visitor and created_at > now() - interval '1 hour') >= 25 then
      return 'busy';
    end if;
    if (select count(*) from public.form_sends
        where visitor = p_visitor and created_at > now() - interval '1 hour') >= 100 then
      return 'busy';
    end if;
  end if;
  return 'ok';
end $$;

revoke all on function public.form_gate(uuid, text) from public, anon, authenticated;
grant execute on function public.form_gate(uuid, text) to service_role;
