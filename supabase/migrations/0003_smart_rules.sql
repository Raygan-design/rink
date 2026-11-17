-- Smart page: IF/THEN rules that change what each visitor sees.
alter table public.pages
  add column if not exists smart_rules jsonb not null default '[]'::jsonb;
