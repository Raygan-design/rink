-- ═══ RUN ONCE, IN ORDER (0056 to 0064), NEVER ALONE ═══
-- Do not re-run this file on its own. It re-creates functions (limit_of, guard_block_plan, enforce_invoice_limit,
-- the answers trigger, ...) as they were at this step, so running it alone after a newer file silently puts OLD versions
-- back. The only file that is safe to run again at any time is 0064_reassert_plan_functions.sql (it restores the final
-- versions). Order and checks: docs/go-live-checklist.md and supabase/migrations/README.md.
-- 0059: the Tip jar card is free for everyone.
-- It only opens a payment link the person pastes in (anyone can add that as a normal link), so it is not behind a plan any more.
-- Countdown and WhatsApp cards still need Starter; Form cards still need Pro. Safe to run twice.
-- Run on staging first, then on live together with 0056, 0057 and 0058.

create or replace function public.guard_block_plan() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid; pf text; plan text; need int; cap int; before_n int; after_n int; nf text; of2 text := null; kind_changed boolean := true;
begin
  if coalesce(auth.role(), '') = 'service_role' or not public.plans_on() then return new; end if;
  if tg_op = 'UPDATE' then of2 := nullif(old.data->>'font', ''); kind_changed := new.kind is distinct from old.kind; end if;
  select owner, theme->>'font' into uid, pf from public.pages where id = new.page_id;
  plan := public.plan_of(uid);
  -- cards: only when a card is added or changes kind (a card already on the page stays)
  if kind_changed then
    need := case new.kind when 'countdown' then 1 when 'whatsapp' then 1 when 'form' then 2 else 0 end;
    if need > public.rank_of(plan) then raise exception 'plan_feature:card:%', new.kind; end if;
  end if;
  -- fonts: refused only when the page ends up over the plan's number AND uses more different fonts than before
  cap := public.limit_of(plan, 'fonts');
  nf := nullif(new.data->>'font', '');
  if cap is not null and nf is not null and nf is distinct from of2 then
    select count(*) into before_n from (
      select pf as f union select nullif(b.data->>'font', '') from public.blocks b where b.page_id = new.page_id
    ) x where f is not null;
    select count(*) into after_n from (
      select pf as f union select nullif(b.data->>'font', '') from public.blocks b where b.page_id = new.page_id and b.id <> new.id union select nf
    ) x where f is not null;
    if after_n > cap and after_n > before_n then raise exception 'plan_feature:fonts'; end if;
  end if;
  return new;
end $$;
-- UNDO: run 0058's guard_block_plan() again (it has "when 'tip' then 2" in the card rule).
