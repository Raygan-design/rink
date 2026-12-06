-- Invoices: (1) what a client typed when they tapped "I have paid this" (how much, and a reference: both optional),
-- and (2) automatic reminders to the client (off unless the owner switches them on for an invoice).
-- Run this in the Supabase SQL editor. Safe to run twice.

alter table public.invoices add column if not exists client_paid_amount numeric(12,2) check (client_paid_amount is null or client_paid_amount > 0);
alter table public.invoices add column if not exists client_paid_ref text not null default '' check (char_length(client_paid_ref) <= 60);

-- auto_remind: email the client 3 days before the due date, then 3 and 10 days after, until paid.
-- reminder_log: what was already sent or skipped: [{ "k": "before3", "at": "2026-12-01T08:00:00Z", "skipped": false }]
alter table public.invoices add column if not exists auto_remind boolean not null default false;
alter table public.invoices add column if not exists reminder_log jsonb not null default '[]'::jsonb;

create index if not exists invoices_auto_remind_idx on public.invoices (auto_remind) where auto_remind;
