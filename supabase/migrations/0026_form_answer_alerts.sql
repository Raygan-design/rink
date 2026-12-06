-- Forms: email the owner when someone sends an answer. On by default; the owner can switch it off per form
-- (Settings tab of the form). Run this in the Supabase SQL editor. Safe to run twice.

alter table public.forms add column if not exists notify_email boolean not null default true;
