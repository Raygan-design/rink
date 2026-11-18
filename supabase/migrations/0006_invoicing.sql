-- Invoicing: make an invoice, send a link, record the money when it lands.
--
-- Nothing here moves money. Rink records what the owner tells it, so the
-- totals on the Invoices screen stay right. Payment providers come later.
--
-- Run this in the Supabase SQL editor before the invoicing code ships.

-- ───────────────────────── people you bill
create table public.invoice_clients (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  email       text not null default '' check (char_length(email) <= 120),
  phone       text not null default '' check (char_length(phone) <= 40),
  note        text not null default '' check (char_length(note) <= 300),
  created_at  timestamptz not null default now()
);
create index invoice_clients_owner_idx on public.invoice_clients(owner, name);

-- ───────────────────────── invoices
-- items is a list of { id, title, qty, price }.
-- pay_ids lists which of the owner's ways to pay (pages.billing.pay) show on this invoice.
create table public.invoices (
  id                   uuid primary key default gen_random_uuid(),
  owner                uuid not null references auth.users(id) on delete cascade,
  client_id            uuid references public.invoice_clients(id) on delete set null,
  number               text not null check (char_length(number) between 1 and 30),
  slug                 text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  status               text not null default 'draft' check (status in ('draft','sent','paid','cancelled')),
  currency             text not null default 'GHS' check (currency in ('GHS','NGN','USD')),
  issue_date           date not null default current_date,
  due_date             date,
  items                jsonb not null default '[]'::jsonb,
  discount             numeric(12,2) not null default 0 check (discount >= 0),
  tax_percent          numeric(5,2)  not null default 0 check (tax_percent between 0 and 100),
  deposit_percent      numeric(5,2)  not null default 0 check (deposit_percent between 0 and 100),
  note                 text not null default '' check (char_length(note) <= 500),
  pay_ids              jsonb not null default '[]'::jsonb,
  sent_at              timestamptz,
  first_seen_at        timestamptz,
  views                int not null default 0,
  paid_at              timestamptz,
  cancelled_at         timestamptz,
  -- the client tapped "I have paid this" on the public page
  client_says_paid_at  timestamptz,
  created_at           timestamptz not null default now(),
  unique (owner, number)
);
create index invoices_owner_idx on public.invoices(owner, created_at desc);
create index invoices_client_idx on public.invoices(client_id);

-- ───────────────────────── money that actually landed
create table public.invoice_payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices(id) on delete cascade,
  amount      numeric(12,2) not null check (amount > 0),
  paid_on     date not null default current_date,
  method      text not null default 'mobile_money'
              check (method in ('mobile_money','bank','cash','card','other')),
  note        text not null default '' check (char_length(note) <= 200),
  created_at  timestamptz not null default now()
);
create index invoice_payments_invoice_idx on public.invoice_payments(invoice_id, paid_on desc);

-- ───────────────────────── how people pay you, and how invoices look
-- Saved once and reused on every invoice:
-- { tagline, currency, dueDays,
--   pay:  [{ id, kind, label, details }],       -- as many ways to pay as they like
--   look: { template, colour, font, logo, stamp, pdf } }
alter table public.pages add column if not exists billing jsonb not null default '{}'::jsonb;

-- ───────────────────────── row level security
alter table public.invoice_clients  enable row level security;
alter table public.invoices         enable row level security;
alter table public.invoice_payments enable row level security;

create policy "own invoice clients" on public.invoice_clients for all
  using (owner = auth.uid()) with check (owner = auth.uid());

create policy "own invoices" on public.invoices for all
  using (owner = auth.uid()) with check (owner = auth.uid());

create policy "own invoice payments" on public.invoice_payments for all
  using (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner = auth.uid()))
  with check (exists (select 1 from public.invoices i where i.id = invoice_id and i.owner = auth.uid()));

-- The public invoice page (/i/slug) is read on the server with the service-role
-- key, the same way a public bio page is, so no policy is needed for visitors.

-- ───────────────────────── a light cap, like the one on short links
create or replace function public.guard_invoices() returns trigger
language plpgsql security definer set search_path = public as $$
declare today int;
begin
  if tg_op = 'INSERT' then
    select count(*) into today from public.invoices
      where owner = new.owner and created_at > now() - interval '1 day';
    if today >= 200 then raise exception 'rate_limit:invoices_day'; end if;
  end if;
  return new;
end $$;

create trigger guard_invoices_trg before insert on public.invoices
  for each row execute function public.guard_invoices();
