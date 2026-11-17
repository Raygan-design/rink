-- Social icons shown under the name on the public page.
alter table public.pages
  add column if not exists socials jsonb not null default '[]'::jsonb;
