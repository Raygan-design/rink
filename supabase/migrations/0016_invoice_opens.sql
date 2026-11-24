-- Counting when a client opens an invoice link: one at a time (no lost counts when two opens arrive together),
-- and the same invoice opened again within 30 minutes (a refresh, a second tap) is not counted again.
alter table public.invoices add column if not exists last_seen_at timestamptz;

create or replace function public.record_invoice_open(p_invoice uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  seen timestamptz;
begin
  -- lock this invoice's row so two opens at the same moment are counted one after the other
  select last_seen_at into seen from public.invoices where id = p_invoice and status <> 'draft' for update;
  if not found then return false; end if;
  if seen is not null and seen > now() - interval '30 minutes' then return false; end if;
  update public.invoices
     set views = views + 1,
         first_seen_at = coalesce(first_seen_at, now()),
         last_seen_at = now()
   where id = p_invoice;
  return true;
end $$;

-- only the server (service role) may count an open
revoke all on function public.record_invoice_open(uuid) from public, anon, authenticated;
grant execute on function public.record_invoice_open(uuid) to service_role;
