-- 0062 · Invoices: month in the owner's time zone, sent invoices stay with their client, mistaken drafts give the slot back,
-- "Bill to" details survive deleting a client, Free can no longer send or turn on reminders.
-- Run after 0060 (0061 and 0063 belong to other changes; the order between them does not matter). Safe to run more than once.
-- Staging first, then live. Everything that limits anything is behind the same switch as 0056 (app_flags.plan_limits).
--
-- What this does:
--   1. accounts.time_zone: the owner's own time zone. "This month" for the invoice count starts at THEIR midnight on the 1st
--      (Lagos, Nairobi, Accra, anywhere), not at UTC midnight. The app saves it (src/lib/invoice-tz-server.ts).
--      The counter still never goes down when an invoice is deleted, with ONE exception: see 2.
--   2. A draft nobody touched (no client, no words, no price, never sent, made in the last 24 hours) gives its slot back when it is
--      deleted, once. So pressing "New invoice" by mistake costs nothing. A sent invoice never gives its slot back.
--   3. Once an invoice has been sent, its client and its number can no longer change, "back to draft" is refused, and a cancelled one
--      cannot be turned into a new draft. (Words and amounts stay editable, so a typo can be fixed.) Without this, "10 a month"
--      was really "10 new ones a month": send, take back, change the client and number, send again.
--   4. The client's name, email and phone are copied onto the invoice when it is sent (invoices.bill_to), and again the moment a
--      client is deleted, so deleting a client never wipes "Bill to" from invoices already sent. Invoices sent before this
--      migration whose client still exists are filled in below. (Invoices whose client was ALREADY deleted cannot be recovered.)
--   5. Free (plans on): cannot send an invoice (draft to sent) and cannot switch on automatic reminders. Opening, viewing, printing,
--      exporting, recording payments on sent invoices and deleting stay open.
--   6. A creation key on invoices, so a double click on "New invoice" makes one invoice, not two.
--   7. Templates: Pro has NO template limit here (limit_of(pro, templates) is already null since 0058; nothing to change).

-- ───────────────────────── 1. the owner's time zone
alter table public.accounts add column if not exists time_zone    text not null default 'UTC';
alter table public.accounts add column if not exists time_zone_at timestamptz;

-- the account's zone, or UTC if it is missing or the database does not know it (safe_tz comes from 0047)
create or replace function public.owner_tz(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select public.safe_tz(coalesce((select time_zone from public.accounts where user_id = uid), 'UTC'))
$$;
revoke all on function public.owner_tz(uuid) from public, anon, authenticated;
grant execute on function public.owner_tz(uuid) to service_role;

-- ───────────────────────── 6. creation key
alter table public.invoices add column if not exists create_key text;
create unique index if not exists invoices_create_key_idx on public.invoices (owner, create_key) where create_key is not null;

-- ───────────────────────── 4. the Bill to copy
alter table public.invoices add column if not exists bill_to jsonb;

-- ───────────────────────── 1. the monthly count, in the owner's month
-- Same counter as 0057 (it only goes up), but the month starts at the owner's midnight on the 1st.
create or replace function public.enforce_invoice_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; tz text := public.owner_tz(new.owner); local_now timestamp := now() at time zone public.owner_tz(new.owner);
        m date; m_start timestamptz; cur int;
begin
  m := date_trunc('month', local_now)::date;
  m_start := (date_trunc('month', local_now)) at time zone tz;   -- the instant the owner's month began
  perform pg_advisory_xact_lock(hashtext('invoices:' || new.owner::text));
  -- the first invoice counted this month starts from the invoices already made this month
  insert into public.invoice_usage (owner, month, n)
    values (new.owner, m, (select count(*) from public.invoices where owner = new.owner and created_at >= m_start) + 1)
  on conflict (owner, month) do update set n = public.invoice_usage.n + 1
  returning n into cur;
  lim := public.limit_of(public.plan_of(new.owner), 'invoices_month');
  if lim is not null and cur > lim then raise exception 'plan_limit:invoices:%', lim; end if;
  return new;
end $$;

-- ───────────────────────── 2. a mistaken, untouched draft gives its slot back (once)
create or replace function public.item_is_blank(it jsonb) returns boolean
language sql immutable as $$
  -- anything that is not a plain 0 or empty price counts as "touched", so a strange value can never make a delete fail
  select coalesce(btrim(it->>'title'), '') = '' and coalesce(it->>'price', '0') ~ '^0*(\.0*)?$'
$$;

create or replace function public.refund_blank_draft() returns trigger
language plpgsql security definer set search_path = public as $$
declare m date;
begin
  if old.status = 'draft' and old.sent_at is null and old.client_id is null and old.created_at > now() - interval '24 hours'
     and coalesce(old.discount, 0) = 0 and coalesce(old.note, '') = ''
     and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(old.items) = 'array' then old.items else '[]'::jsonb end) e where not public.item_is_blank(e))
  then
    m := date_trunc('month', old.created_at at time zone public.owner_tz(old.owner))::date;
    update public.invoice_usage set n = n - 1 where owner = old.owner and month = m and n > 0;
  end if;
  return old;
end $$;
drop trigger if exists refund_blank_draft_trg on public.invoices;
create trigger refund_blank_draft_trg after delete on public.invoices
  for each row execute function public.refund_blank_draft();

-- ───────────────────────── 3 + 4 + 5. sent invoices, the Bill to copy, and Free
create or replace function public.guard_invoice_sent() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
begin
  -- the copy of the client's details is made the moment an invoice is sent, whoever sends it (the browser, the server, a payment on a draft)
  if new.sent_at is not null and old.sent_at is null and new.client_id is not null and new.bill_to is null then
    select name, email, phone into c from public.invoice_clients where id = new.client_id;
    if found then new.bill_to := jsonb_build_object('name', c.name, 'email', coalesce(c.email, ''), 'phone', coalesce(c.phone, '')); end if;
  end if;
  if not browser or not public.plans_on() then return new; end if;

  if old.sent_at is not null then
    if new.sent_at is distinct from old.sent_at then raise exception 'sent_invoice:locked'; end if;
    if new.status = 'draft' then raise exception 'sent_invoice:locked'; end if;
    if new.number is distinct from old.number then raise exception 'sent_invoice:locked'; end if;
    -- the client: it may be taken away only when the client was deleted (the copy is kept), and given once to a sent invoice that never had one
    if new.client_id is distinct from old.client_id and not (
         new.client_id is null and new.bill_to is not null
         or old.client_id is null and old.bill_to is null) then
      raise exception 'sent_invoice:locked';
    end if;
  end if;

  -- Free cannot send, and cannot turn on automatic reminders
  if public.plan_of(new.owner) = 'free' then
    if new.sent_at is not null and old.sent_at is null then raise exception 'plan_feature:send'; end if;
    if coalesce(new.auto_remind, false) and not coalesce(old.auto_remind, false) then raise exception 'plan_feature:send'; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_invoice_sent_trg on public.invoices;
create trigger guard_invoice_sent_trg before update on public.invoices
  for each row execute function public.guard_invoice_sent();

-- deleting a client: keep the Bill to details on every invoice already sent to them (the link then goes blank, the copy stays)
create or replace function public.keep_bill_to_on_client_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.invoices
    set bill_to = jsonb_build_object('name', old.name, 'email', coalesce(old.email, ''), 'phone', coalesce(old.phone, ''))
    where client_id = old.id and sent_at is not null and bill_to is null;
  return old;
end $$;
drop trigger if exists keep_bill_to_trg on public.invoice_clients;
create trigger keep_bill_to_trg before delete on public.invoice_clients
  for each row execute function public.keep_bill_to_on_client_delete();

-- backfill: invoices already sent whose client still exists (run as the owner of the database, so the guard above lets it through)
update public.invoices i
  set bill_to = jsonb_build_object('name', c.name, 'email', coalesce(c.email, ''), 'phone', coalesce(c.phone, ''))
  from public.invoice_clients c
  where i.client_id = c.id and i.sent_at is not null and i.bill_to is null;

-- UNDO (not run):
--   drop trigger if exists guard_invoice_sent_trg on public.invoices; drop function if exists public.guard_invoice_sent();
--   drop trigger if exists keep_bill_to_trg on public.invoice_clients; drop function if exists public.keep_bill_to_on_client_delete();
--   drop trigger if exists refund_blank_draft_trg on public.invoices; drop function if exists public.refund_blank_draft(); drop function if exists public.item_is_blank(jsonb);
--   -- enforce_invoice_limit: re-create from 0057. The new columns (accounts.time_zone, invoices.bill_to, invoices.create_key) can stay.
