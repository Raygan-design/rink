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
  reserved text[] := array['_next', 'about', 'abuse', 'account', 'admin', 'administrator', 'api', 'app', 'apple-icon', 'assets', 'auth', 'billing', 'blog', 'careers', 'cdn', 'contact', 'dashboard', 'demo', 'developers', 'discover', 'docs', 'download', 'downloads', 'email', 'explore', 'f', 'favicon', 'favicon.ico', 'feedback', 'forgot-password', 'form', 'forms', 'hello', 'help', 'home', 'i', 'icon', 'images', 'index', 'info', 'invoice', 'invoices', 'jobs', 'l', 'legal', 'link', 'linkinbio', 'login', 'logout', 'mail', 'manifest', 'manifest.webmanifest', 'me', 'media', 'mod', 'moderator', 'no-reply', 'noreply', 'null', 'official', 'onboarding', 'opengraph-image', 'owner', 'p', 'page', 'pages', 'payments', 'postmaster', 'press', 'pricing', 'privacy', 'public', 'report', 'reset-password', 'rink', 'rink-official', 'rink-support', 'rink-team', 'rinkadmin', 'rinkapp', 'rinkbio', 'rinkhq', 'rinkofficial', 'rinksupport', 'rinkteam', 'robots', 'robots.txt', 'root', 'safety', 'search', 'security', 'settings', 'shorten', 'signout', 'signup', 'sitemap', 'sitemap.xml', 'staff', 'staging', 'static', 'status', 'support', 'system', 'team', 'terms', 'trending', 'trust', 'u', 'undefined', 'upload', 'uploads', 'verified', 'verify', 'webmaster', 'welcome', 'www', 'zuribloom', 'zuribloom-book', 'zuribloom-instagram', 'zuribloom-merch', 'zuribloom-spotify', 'zuribloom-tickets', 'zuribloom-tiktok', 'zuribloom-video', 'zuribloom-whatsapp', 'zuribloom-youtube'];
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
