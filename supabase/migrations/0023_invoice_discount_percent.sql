-- A discount can be a percentage as well as a fixed amount.
-- 0 means "use the fixed amount in `discount`" (every invoice made before this); above 0 means "take this % off the subtotal".
alter table public.invoices
  add column if not exists discount_percent numeric(5,2) not null default 0 check (discount_percent >= 0 and discount_percent <= 100);
