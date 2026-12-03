-- "Show my page in Google" (Settings → Account).
-- On by default: every page can be found in search. A creator who turns it off keeps the page
-- working for anyone with the link, but it is left out of the sitemap and tells search engines
-- not to list it (noindex).
alter table public.pages add column if not exists searchable boolean not null default true;
