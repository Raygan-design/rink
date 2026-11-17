-- rink · initial schema
-- Run in the Supabase SQL editor, or with `supabase db push`.

create extension if not exists pgcrypto;

-- ───────────────────────── pages (one per user)
create table public.pages (
  id            uuid primary key default gen_random_uuid(),
  owner         uuid not null unique references auth.users(id) on delete cascade,
  username      text not null unique check (username ~ '^[a-z0-9_.-]{3,30}$'),
  display_name  text not null default '',
  bio           text not null default '' check (char_length(bio) <= 160),
  avatar_url    text,
  layout        text not null default 'bento' check (layout in ('list','bento','featured')),
  use_case      text,
  theme         jsonb not null default '{
    "bg":"#FFE9E3","text":"#14130F","accent":"#FF5A36",
    "button":"#FFFFFF","buttonText":"#14130F","radius":18,
    "font":"space-grotesk"
  }'::jsonb,
  published     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ───────────────────────── short links (trackable)
create table public.links (
  id             uuid primary key default gen_random_uuid(),
  owner          uuid not null references auth.users(id) on delete cascade,
  slug           text not null unique check (slug ~ '^[a-z0-9_-]{1,40}$'),
  title          text not null default '',
  destination    text not null check (destination ~* '^https?://'),
  active         boolean not null default true,
  expires_at     timestamptz,
  password_hash  text,
  created_at     timestamptz not null default now()
);
create index links_owner_idx on public.links(owner);

-- ───────────────────────── blocks on a page
create table public.blocks (
  id          uuid primary key default gen_random_uuid(),
  page_id     uuid not null references public.pages(id) on delete cascade,
  kind        text not null check (kind in
                ('link','heading','note','now','countdown','whatsapp','tip','map','video','music','photo')),
  size        text not null default 'w' check (size in ('s','w','t','l','full')),
  position    int  not null default 0,
  data        jsonb not null default '{}'::jsonb,
  link_id     uuid references public.links(id) on delete set null,
  visible     boolean not null default true,
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index blocks_page_idx on public.blocks(page_id, position);

-- ───────────────────────── bio links (tag per place you share your page)
create table public.bio_links (
  id          uuid primary key default gen_random_uuid(),
  page_id     uuid not null references public.pages(id) on delete cascade,
  platform    text not null,
  label       text not null,
  tag         text not null check (tag ~ '^[a-z0-9_-]{1,20}$'),
  created_at  timestamptz not null default now(),
  unique (page_id, tag)
);

-- ───────────────────────── tracking events (written by the server only)
create table public.clicks (
  id            bigint generated always as identity primary key,
  link_id       uuid not null references public.links(id) on delete cascade,
  ts            timestamptz not null default now(),
  country       text, city text,
  device        text, browser text, os text,
  referrer      text,
  bio_tag       text,
  visitor_hash  text
);
create index clicks_link_ts_idx on public.clicks(link_id, ts desc);

create table public.page_views (
  id            bigint generated always as identity primary key,
  page_id       uuid not null references public.pages(id) on delete cascade,
  ts            timestamptz not null default now(),
  country       text, city text,
  device        text, browser text, os text,
  referrer      text,
  bio_tag       text,
  visitor_hash  text
);
create index page_views_page_ts_idx on public.page_views(page_id, ts desc);

-- ───────────────────────── row level security
alter table public.pages      enable row level security;
alter table public.links      enable row level security;
alter table public.blocks     enable row level security;
alter table public.bio_links  enable row level security;
alter table public.clicks     enable row level security;
alter table public.page_views enable row level security;

create policy "own page"   on public.pages     for all using (owner = auth.uid()) with check (owner = auth.uid());
create policy "own links"  on public.links     for all using (owner = auth.uid()) with check (owner = auth.uid());

create policy "own blocks" on public.blocks for all
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner = auth.uid()))
  with check (exists (select 1 from public.pages p where p.id = page_id and p.owner = auth.uid()));

create policy "own bio links" on public.bio_links for all
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner = auth.uid()))
  with check (exists (select 1 from public.pages p where p.id = page_id and p.owner = auth.uid()));

-- Owners can READ their analytics. Nobody can write them from the browser:
-- inserts happen on the server with the service-role key.
create policy "read own clicks" on public.clicks for select
  using (exists (select 1 from public.links l where l.id = link_id and l.owner = auth.uid()));

create policy "read own views" on public.page_views for select
  using (exists (select 1 from public.pages p where p.id = page_id and p.owner = auth.uid()));

-- ───────────────────────── storage bucket for avatars
insert into storage.buckets (id, name, public) values ('avatars','avatars', true)
on conflict (id) do nothing;

create policy "avatars public read" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatars owner write" on storage.objects for insert
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "avatars owner update" on storage.objects for update
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
