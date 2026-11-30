-- Forms, part 2 (matches the Figma designs): a form can be a Draft, stop taking answers after a number or on a date,
-- and ask for one answer for each person.
--
-- Run this in the Supabase SQL editor after 0018_forms.sql. Safe to run twice.

alter table public.forms drop constraint if exists forms_status_check;
alter table public.forms add constraint forms_status_check check (status in ('draft', 'open', 'closed'));

-- new forms start as drafts: the link says "not open yet" until the owner turns answers on
alter table public.forms alter column status set default 'draft';

alter table public.forms add column if not exists max_answers int check (max_answers is null or max_answers > 0);
alter table public.forms add column if not exists close_on date;
alter table public.forms add column if not exists one_per_person boolean not null default false;
