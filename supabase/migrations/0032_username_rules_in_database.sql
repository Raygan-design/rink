-- Usernames, enforced by the database too (December 2026). Run this in the Supabase SQL editor after 0031. Safe to run twice.
--
-- Until now the "reserved names" rule (admin, support, login, ...) and the "once every 21 days" rule lived in the app
-- only. Anyone who talked to Supabase directly could take a reserved name, or reset the 21-day clock. Now:
--   1. a page can never have a reserved username (on create or change); names already taken are left alone,
--   2. the 21-day clock (username_changed_at) can only be set by the database itself and the server, never by a logged-in browser.
-- Keep the list below the same as RESERVED_USERNAMES in src/lib/brand.ts and RESERVED_ENDINGS in src/lib/safe-url.ts.

create or replace function public.pages_username_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  reserved text[] := array['_next', 'about', 'account', 'admin', 'api', 'app', 'apple-icon', 'auth', 'billing', 'blog', 'contact', 'dashboard', 'demo', 'f', 'favicon', 'favicon.ico', 'forgot-password', 'form', 'forms', 'help', 'home', 'i', 'icon', 'index', 'invoice', 'invoices', 'l', 'link', 'login', 'logout', 'manifest', 'manifest.webmanifest', 'me', 'null', 'onboarding', 'opengraph-image', 'p', 'page', 'pages', 'pricing', 'privacy', 'report', 'reset-password', 'rink', 'rinkbio', 'robots', 'robots.txt', 'security', 'settings', 'shorten', 'signout', 'signup', 'sitemap', 'sitemap.xml', 'static', 'status', 'support', 'terms', 'u', 'undefined', 'verify', 'welcome', 'www', 'zuribloom', 'zuribloom-book', 'zuribloom-instagram', 'zuribloom-merch', 'zuribloom-spotify', 'zuribloom-tickets', 'zuribloom-tiktok', 'zuribloom-video', 'zuribloom-whatsapp', 'zuribloom-youtube'];
  browser boolean := coalesce(auth.role(), '') in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' or new.username is distinct from old.username then
    if lower(new.username) = any (reserved) and browser then
      raise exception 'username_reserved' using hint = 'That name is reserved.';
    end if;
  end if;
  if tg_op = 'UPDATE' and browser and new.username is not distinct from old.username then
    -- the clock only moves when the link really changes (the 21-day trigger does that)
    new.username_changed_at := old.username_changed_at;
  end if;
  if tg_op = 'INSERT' and browser then
    new.username_changed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists pages_username_guard on public.pages;
create trigger pages_username_guard
  before insert or update on public.pages
  for each row execute function public.pages_username_guard();

revoke execute on function public.pages_username_guard() from public, anon, authenticated;
grant execute on function public.pages_username_guard() to service_role;
