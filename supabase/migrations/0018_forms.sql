-- Forms: make a form, share its link (rinkbio.com/f/name) or put it on your page as a card,
-- and read the answers in a dashboard inbox.
--
-- Run this in the Supabase SQL editor before the Forms code ships.
-- Nothing here is limited by plan (only the CSV download follows the same plan rule as analytics).

-- ───────────────────────── forms
-- questions is a list of { id, type, label, help, required, options[], ... } (see src/lib/forms.ts)
-- look is { follow, bg, text, accent, button, buttonText, font, radius } and only holds the changes made to the page's own look
create table public.forms (
  id             uuid primary key default gen_random_uuid(),
  owner          uuid not null references auth.users(id) on delete cascade,
  slug           text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  title          text not null default 'Untitled form' check (char_length(title) between 1 and 80),
  description    text not null default '' check (char_length(description) <= 400),
  status         text not null default 'open' check (status in ('open', 'closed')),
  questions      jsonb not null default '[]'::jsonb,
  look           jsonb not null default '{}'::jsonb,
  button_label   text not null default 'Send' check (char_length(button_label) <= 30),
  thank_you      text not null default 'Thank you. Your answers are in.' check (char_length(thank_you) <= 300),
  closed_message text not null default 'This form is not taking answers right now.' check (char_length(closed_message) <= 300),
  template       text not null default 'blank',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index forms_owner_idx on public.forms(owner, created_at desc);

-- ───────────────────────── answers
-- answers is { "<question id>": "text" | ["choice", ...] | { "name": "...", "path": "..." } }
create table public.form_responses (
  id          uuid primary key default gen_random_uuid(),
  form_id     uuid not null references public.forms(id) on delete cascade,
  answers     jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index form_responses_form_idx on public.form_responses(form_id, created_at desc);
create index form_responses_unread_idx on public.form_responses(form_id) where read_at is null;

-- ───────────────────────── row level security
alter table public.forms          enable row level security;
alter table public.form_responses enable row level security;

create policy "own forms" on public.forms for all
  using (owner = auth.uid()) with check (owner = auth.uid());

-- The owner reads, ticks as read, and deletes answers. Visitors never write directly:
-- the public form (/f/name) saves answers on the server with the service-role key, after checking the form is open.
create policy "own answers read" on public.form_responses for select
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner = auth.uid()));
create policy "own answers update" on public.form_responses for update
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner = auth.uid()))
  with check (exists (select 1 from public.forms f where f.id = form_id and f.owner = auth.uid()));
create policy "own answers delete" on public.form_responses for delete
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner = auth.uid()));

-- ───────────────────────── light caps against floods
create or replace function public.guard_forms() returns trigger
language plpgsql security definer set search_path = public as $$
declare made int;
begin
  select count(*) into made from public.forms where owner = new.owner and created_at > now() - interval '1 day';
  if made >= 100 then raise exception 'rate_limit:forms_day'; end if;
  return new;
end $$;
create trigger guard_forms_trg before insert on public.forms
  for each row execute function public.guard_forms();

create or replace function public.guard_form_responses() returns trigger
language plpgsql security definer set search_path = public as $$
declare recent int;
begin
  select count(*) into recent from public.form_responses where form_id = new.form_id and created_at > now() - interval '1 minute';
  if recent >= 30 then raise exception 'rate_limit:form_answers'; end if;
  return new;
end $$;
create trigger guard_form_responses_trg before insert on public.form_responses
  for each row execute function public.guard_form_responses();

-- keep updated_at honest
create or replace function public.touch_forms() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger touch_forms_trg before update on public.forms
  for each row execute function public.touch_forms();

-- ───────────────────────── a Form card on the page
alter table public.blocks drop constraint if exists blocks_kind_check;
alter table public.blocks add constraint blocks_kind_check check (kind in
  ('link','heading','note','now','countdown','whatsapp','tip','map','video','music','photo','form'));

-- ───────────────────────── files people attach to a form
-- Private: nobody can open a file by its address. The owner gets a link that lasts an hour, made on the server.
insert into storage.buckets (id, name, public, file_size_limit)
values ('form-files', 'form-files', false, 3145728)
on conflict (id) do nothing;
