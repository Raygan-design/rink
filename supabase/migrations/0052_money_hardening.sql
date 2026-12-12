-- 0052 · Money hardening for invoices. Safe to run more than once.
--
--  1. A payment can never push an invoice past what it is worth, even when two tabs record at the same moment:
--     the database locks the invoice row, adds up what is already recorded, and refuses an overpayment.
--  2. A payment can carry an idempotency key (made by the Mark as paid window). The same key on the same invoice
--     is stored once, so a double tap or a retry after a lost reply can never count twice.
--  3. A paid invoice, or one with payments, can't be cancelled (the app says so in plain words first).
--  4. edited_at / edit_note: set when the amounts of an invoice the client may already have seen were changed.
--     The public invoice shows "Updated on <date>" from edited_at.
--
-- The app keeps its own friendly checks and works before this is run (it falls back when a column is missing).

-- ───────────────────────── 4. edited_at / edit_note
alter table public.invoices add column if not exists edited_at timestamptz;
alter table public.invoices add column if not exists edit_note text not null default '';
do $$ begin
  alter table public.invoices add constraint invoices_edit_note_len check (char_length(edit_note) <= 300);
exception when duplicate_object then null; end $$;

-- ───────────────────────── 2. idempotency key on payments
alter table public.invoice_payments add column if not exists idem_key text;
do $$ begin
  alter table public.invoice_payments add constraint invoice_payments_idem_len check (idem_key is null or char_length(idem_key) between 8 and 64);
exception when duplicate_object then null; end $$;
create unique index if not exists invoice_payments_idem_uidx on public.invoice_payments (invoice_id, idem_key) where idem_key is not null;

-- ───────────────────────── 1. what an invoice adds up to (the same sum as totals() in src/lib/invoices.ts)
create or replace function public.invoice_total_of(p_items jsonb, p_discount numeric, p_discount_pct numeric, p_tax numeric)
returns numeric language plpgsql immutable set search_path = public as $$
declare sub numeric; disc numeric; taxv numeric;
begin
  select coalesce(sum(round(round(coalesce((i->>'qty')::numeric, 0), 2) * round(coalesce((i->>'price')::numeric, 0), 2), 2)), 0)
    into sub from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i;
  sub := round(sub, 2);
  if coalesce(p_discount_pct, 0) > 0 then
    disc := round(sub * least(100, p_discount_pct) / 100, 2);
  else
    disc := least(sub, round(coalesce(p_discount, 0), 2));
  end if;
  taxv := round((sub - disc) * round(coalesce(p_tax, 0), 2) / 100, 2);
  return round(sub - disc + taxv, 2);
end $$;

-- Runs before every payment is stored. The invoice row is locked first, so two payments recorded at the same time
-- take turns: the second one sees the first one's money. One cent of slack for rounding.
create or replace function public.guard_invoice_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv public.invoices%rowtype; total numeric; paid numeric; pct numeric;
begin
  select * into inv from public.invoices where id = new.invoice_id for update;
  if not found then return new; end if; -- the foreign key reports a missing invoice
  if inv.status = 'cancelled' then raise exception 'payment_on_cancelled'; end if;
  begin
    pct := coalesce((to_jsonb(inv)->>'discount_percent')::numeric, 0);
    total := public.invoice_total_of(inv.items, inv.discount, pct, inv.tax_percent);
  exception when others then
    return new; -- an unreadable invoice is left to the app's own checks
  end;
  if total > 0 then
    select coalesce(sum(amount), 0) into paid from public.invoice_payments where invoice_id = new.invoice_id;
    if paid + new.amount > total + 0.01 then raise exception 'overpay:invoice'; end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_invoice_payment_trg on public.invoice_payments;
create trigger guard_invoice_payment_trg before insert on public.invoice_payments
  for each row execute function public.guard_invoice_payment();

-- ───────────────────────── 3. no cancelling money that has landed
create or replace function public.guard_invoice_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    if old.status = 'paid' or exists (select 1 from public.invoice_payments where invoice_id = old.id) then
      raise exception 'cancel_with_payments';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_invoice_cancel_trg on public.invoices;
create trigger guard_invoice_cancel_trg before update of status on public.invoices
  for each row execute function public.guard_invoice_cancel();

-- ───────────────────────── undo (run these by hand to take 0052 back out; nothing is lost)
-- drop trigger if exists guard_invoice_cancel_trg on public.invoices;
-- drop function if exists public.guard_invoice_cancel();
-- drop trigger if exists guard_invoice_payment_trg on public.invoice_payments;
-- drop function if exists public.guard_invoice_payment();
-- drop function if exists public.invoice_total_of(jsonb, numeric, numeric, numeric);
-- drop index if exists public.invoice_payments_idem_uidx;
-- alter table public.invoice_payments drop constraint if exists invoice_payments_idem_len;
-- alter table public.invoice_payments drop column if exists idem_key;
-- alter table public.invoices drop constraint if exists invoices_edit_note_len;
-- alter table public.invoices drop column if exists edit_note;
-- alter table public.invoices drop column if exists edited_at;
