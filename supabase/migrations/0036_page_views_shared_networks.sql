-- Page views had lower limits than clicks (migration 0030 raised the click limits for shared mobile-carrier addresses):
-- 1,200 an hour per network and no overall cap. In a viral moment on one carrier, views stopped at 1,200 while taps kept
-- counting to 3,000, so taps could look bigger than views. Now the same as clicks: 3,000 an hour per network on one page,
-- and 5,000 an hour per page in total. The per-visitor and 10-second repeat rules are unchanged. Same function, same grants.
create or replace function public.record_view(
  p_page uuid, p_country text, p_city text, p_device text, p_browser text, p_os text,
  p_referrer text, p_bio_tag text, p_visitor text, p_via text default 'link', p_net text default null, p_smart text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_via is null or p_via not in ('link', 'qr') then p_via := 'link'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_page::text || coalesce(p_visitor, ''), 0));
  if p_visitor is not null then
    if exists (select 1 from public.page_views where page_id = p_page and visitor_hash = p_visitor and ts > now() - interval '10 seconds') then return false; end if;
    if (select count(*) from public.page_views where page_id = p_page and visitor_hash = p_visitor and ts > now() - interval '1 hour') > 599 then return false; end if;
  end if;
  if p_net is not null and (select count(*) from (select 1 from public.page_views where page_id = p_page and net = p_net and ts > now() - interval '1 hour' limit 3000) s) >= 3000 then return false; end if;
  if (select count(*) from (select 1 from public.page_views where page_id = p_page and ts > now() - interval '1 hour' limit 5000) s) >= 5000 then return false; end if;
  insert into public.page_views (page_id, country, city, device, browser, os, referrer, bio_tag, visitor_hash, via, net, smart)
  values (p_page, left(p_country, 2), left(p_city, 80), left(p_device, 12), left(p_browser, 20), left(p_os, 20),
          left(p_referrer, 80), left(p_bio_tag, 20), left(p_visitor, 40), p_via, left(p_net, 40), left(p_smart, 40));
  insert into public.analytics_totals (subject, kind, n) values (p_page, 'page_views', 1)
    on conflict (subject, kind) do update set n = public.analytics_totals.n + 1;
  return true;
end $$;
