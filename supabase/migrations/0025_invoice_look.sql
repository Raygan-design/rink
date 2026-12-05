-- rink · each invoice keeps its own look (words, columns, colour, font, logo, layout, the line under the name).
-- Before this the look was one copy on the page, shared by every invoice, so changing a word changed them all.
alter table public.invoices add column if not exists look jsonb;

-- Old invoices get the page's current look once, so they stay exactly as they look today.
update public.invoices i
set look = coalesce(p.billing -> 'look', '{}'::jsonb) || case when p.billing ? 'tagline' then jsonb_build_object('tagline', p.billing ->> 'tagline') else '{}'::jsonb end
from public.pages p
where p.owner = i.owner and i.look is null;
