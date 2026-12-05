-- rink · subscriptions: country, saved payment methods, the plan someone pays for, and receipts.
-- Nothing here holds a card number or a mobile money PIN. A card is kept as brand + last 4 + expiry;
-- the provider's own token (provider_ref) is the only thing that can charge it. Only the server writes.

alter table public.accounts add column if not exists country text check (country is null or country ~ '^[A-Z]{2}$');

create table if not exists public.payment_methods (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('card','momo')),
  brand       text not null,                 -- visa | mastercard | mtn | telecel | airteltigo
  last4       text not null,                 -- last 4 digits of the card or of the phone number
  masked      text not null,                 -- what we show: "Visa ending 4242" or "MTN MoMo 024 *** 4567"
  exp_month   int check (exp_month between 1 and 12),
  exp_year    int,
  nickname    text check (nickname is null or char_length(nickname) <= 40),
  is_default  boolean not null default false,
  is_backup   boolean not null default false,
  provider    text not null default 'test',  -- 'test' until a real payment provider is connected
  provider_ref text,
  created_at  timestamptz not null default now()
);
create unique index if not exists payment_methods_one_default on public.payment_methods (user_id) where is_default;
create unique index if not exists payment_methods_one_backup on public.payment_methods (user_id) where is_backup;
create index if not exists payment_methods_user on public.payment_methods (user_id);

create table if not exists public.subscriptions (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  plan        text not null check (plan in ('starter','pro','studio')),
  period      text not null check (period in ('monthly','yearly')),
  currency    text not null check (currency in ('GHS','USD')),
  amount      numeric(12,2) not null,        -- what each period costs
  status      text not null default 'active' check (status in ('active','past_due')),
  period_end  timestamptz not null,
  cancel_at_period_end boolean not null default false,
  method_id   uuid references public.payment_methods(id) on delete set null,
  last_failed_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  plan        text not null,
  period      text not null,
  currency    text not null,
  amount      numeric(12,2) not null,
  status      text not null check (status in ('paid','failed')),
  method_label text,
  created_at  timestamptz not null default now()
);
create index if not exists payments_user on public.payments (user_id, created_at desc);

alter table public.payment_methods enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
drop policy if exists "read own methods" on public.payment_methods;
create policy "read own methods" on public.payment_methods for select using (user_id = auth.uid());
drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions for select using (user_id = auth.uid());
drop policy if exists "read own payments" on public.payments;
create policy "read own payments" on public.payments for select using (user_id = auth.uid());
-- No insert/update/delete policies: only the server (service role) changes these.

-- Table permissions (new Supabase projects do not add these on their own).
grant select on public.payment_methods, public.subscriptions, public.payments to authenticated;
grant all on public.payment_methods, public.subscriptions, public.payments to service_role;
