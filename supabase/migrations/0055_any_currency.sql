-- 0055 · Invoices can be in any currency
-- Until now an invoice could only be in cedis, naira or US dollars. Now any currency can be used (Kenyan shillings,
-- rand, pounds, ...), so the short list is replaced by "three capital letters" (an ISO currency code).
-- Subscriptions are unchanged: they are charged in cedis or US dollars only.
alter table public.invoices drop constraint if exists invoices_currency_check;
alter table public.invoices add constraint invoices_currency_check check (currency ~ '^[A-Z]{3}$');
