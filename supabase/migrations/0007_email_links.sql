-- Email links: a card or short link can now open someone's email app
-- (mailto:you@email.com) as well as a web page (http:// or https://).
alter table public.links drop constraint if exists links_destination_check;
alter table public.links add constraint links_destination_check
  check (destination ~* '^https?://' or destination ~* '^mailto:[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');
