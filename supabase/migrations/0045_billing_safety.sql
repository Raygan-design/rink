-- rink · billing safety (QA round, payments). Safe to run more than once. RLS stays on; nothing here is callable
-- by signed-in people: only the server (service role) runs these functions.
--
-- 1. payments: an idempotency key (one payment per thing charged), a receipt number, the period it paid for and
--    the kind/last 4 of the method (masked; never a full number).
-- 2. subscriptions: card_fallback ("Use my card if mobile money isn't available", off by default), a downgrade or
--    period switch waiting for the end of the period, retry count and reason for past_due, reminder bookkeeping.
-- 3. apply_plan(): sets the account's plan AND pauses Smart rules over the new plan's limit (rules live as jsonb
--    in pages.smart_rules, so each paused rule gets "paused_by_plan": true; nothing is deleted).
-- 4. charge_period(): records the payment, updates the subscription (compare-and-set) and changes the plan in
--    ONE transaction. If the subscription moved on in the meantime (another tab, the daily run), nothing is kept.
-- 5. fail_period() and end_subscription(): the same idea for a failed charge and for the end of a plan.
-- 6. invoices: a small per-invoice limit on "I have paid this" (see src/lib/invoice-claim.ts).

-- ───────────── 1. payments
alter table public.payments add column if not exists idempotency_key text;
alter table public.payments add column if not exists kind text;
alter table public.payments add column if not exists period_start timestamptz;
alter table public.payments add column if not exists period_end timestamptz;
alter table public.payments add column if not exists method_kind text;
alter table public.payments add column if not exists method_last4 text;
create sequence if not exists public.payments_receipt_seq;
alter table public.payments add column if not exists receipt_no bigint default nextval('public.payments_receipt_seq');
create unique index if not exists payments_idempotency on public.payments (idempotency_key);
create unique index if not exists payments_receipt_no on public.payments (receipt_no);
grant usage, select on sequence public.payments_receipt_seq to service_role;

-- ───────────── 2. subscriptions
alter table public.subscriptions add column if not exists card_fallback boolean not null default false;
alter table public.subscriptions add column if not exists pending_plan text;
alter table public.subscriptions add column if not exists pending_period text;
alter table public.subscriptions add column if not exists retry_count int not null default 0;
alter table public.subscriptions add column if not exists past_due_reason text;
alter table public.subscriptions add column if not exists reminder_sent_for timestamptz;
do $$ begin
  alter table public.subscriptions add constraint subscriptions_pending_plan_check check (pending_plan is null or pending_plan in ('starter','pro'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.subscriptions add constraint subscriptions_pending_period_check check (pending_period is null or pending_period in ('monthly','yearly'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.subscriptions add constraint subscriptions_past_due_reason_check check (past_due_reason is null or past_due_reason in ('failed','momo'));
exception when duplicate_object then null; end $$;
create index if not exists subscriptions_due on public.subscriptions (period_end);

-- ───────────── 3. plan + Smart rules
create or replace function public.apply_plan(p_user uuid, p_plan text) returns void
language plpgsql security definer set search_path = public as $$
declare lim int; v_plan text := case when p_plan = 'studio' then 'pro' else p_plan end;
begin
  if v_plan not in ('free','starter','pro') then raise exception 'bad_plan:%', p_plan; end if;
  update public.accounts set plan = v_plan where user_id = p_user;
  lim := public.limit_of(v_plan, 'smart_rules');
  -- the first `lim` switched-on rules keep working; later switched-on rules are paused (kept, not deleted)
  update public.pages p set smart_rules = coalesce((
    select jsonb_agg(case when lim is not null and (x.r->>'enabled')::boolean is true and x.rk > lim
                          then x.r || '{"paused_by_plan": true}'::jsonb else x.r - 'paused_by_plan' end order by x.ord)
    from (select e.r, e.ord, sum(case when (e.r->>'enabled')::boolean is true then 1 else 0 end) over (order by e.ord) as rk
          from jsonb_array_elements(p.smart_rules) with ordinality as e(r, ord)) x
  ), '[]'::jsonb)
  where p.owner = p_user and jsonb_typeof(p.smart_rules) = 'array' and jsonb_array_length(p.smart_rules) > 0;
end $$;

-- ───────────── 4. one transaction for a successful charge
-- p_expect: null to start a new subscription, else {"period_end","status","plan"} the row must still have.
-- p_sub:    {"plan","period","currency","amount","period_end","method_id","pending_plan"?,"pending_period"?}
-- p_pay:    null (nothing to charge) or {"plan","period","currency","amount","method_label","method_kind","method_last4","period_start","period_end"}
create or replace function public.charge_period(p_user uuid, p_key text, p_kind text, p_expect jsonb, p_sub jsonb, p_pay jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_no bigint; n int;
begin
  if p_pay is not null and coalesce((p_pay->>'amount')::numeric, 0) > 0 then
    insert into public.payments (user_id, plan, period, currency, amount, status, method_label, method_kind, method_last4, period_start, period_end, idempotency_key, kind)
    values (p_user, p_pay->>'plan', p_pay->>'period', p_pay->>'currency', (p_pay->>'amount')::numeric, 'paid', p_pay->>'method_label',
            p_pay->>'method_kind', p_pay->>'method_last4', (p_pay->>'period_start')::timestamptz, (p_pay->>'period_end')::timestamptz, p_key, p_kind)
    on conflict (idempotency_key) do nothing
    returning id, receipt_no into v_id, v_no;
    if v_id is null then return jsonb_build_object('ok', false, 'reason', 'duplicate'); end if;
  end if;

  if p_expect is null then
    insert into public.subscriptions (user_id, plan, period, currency, amount, status, period_end, cancel_at_period_end, method_id, last_failed_at, retry_count, past_due_reason, pending_plan, pending_period, reminder_sent_for, updated_at)
    values (p_user, p_sub->>'plan', p_sub->>'period', p_sub->>'currency', (p_sub->>'amount')::numeric, 'active', (p_sub->>'period_end')::timestamptz, false,
            nullif(p_sub->>'method_id', '')::uuid, null, 0, null, null, null, null, now())
    on conflict (user_id) do nothing;
  else
    update public.subscriptions set
      plan = p_sub->>'plan', period = p_sub->>'period', currency = p_sub->>'currency', amount = (p_sub->>'amount')::numeric,
      status = 'active', period_end = (p_sub->>'period_end')::timestamptz, cancel_at_period_end = false,
      method_id = coalesce(nullif(p_sub->>'method_id', '')::uuid, method_id), last_failed_at = null, retry_count = 0, past_due_reason = null,
      pending_plan = p_sub->>'pending_plan', pending_period = p_sub->>'pending_period', reminder_sent_for = null, updated_at = now()
    where user_id = p_user and period_end = (p_expect->>'period_end')::timestamptz and status = p_expect->>'status' and plan = p_expect->>'plan';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'billing_conflict'; end if; -- rolls back the payment above too

  perform public.apply_plan(p_user, p_sub->>'plan');
  return jsonb_build_object('ok', true, 'payment_id', v_id, 'receipt_no', v_no);
end $$;

-- ───────────── 5. a failed charge (or mobile money that ran out) and the end of a plan
-- p_reason: 'failed' (card declined / nothing to charge) or 'momo' (mobile money is renewed by hand)
create or replace function public.fail_period(p_user uuid, p_key text, p_expect jsonb, p_reason text, p_pay jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; n int;
begin
  if p_pay is not null then
    insert into public.payments (user_id, plan, period, currency, amount, status, method_label, method_kind, method_last4, period_start, period_end, idempotency_key, kind)
    values (p_user, p_pay->>'plan', p_pay->>'period', p_pay->>'currency', (p_pay->>'amount')::numeric, 'failed', p_pay->>'method_label',
            p_pay->>'method_kind', p_pay->>'method_last4', null, null, p_key, 'failed')
    on conflict (idempotency_key) do nothing
    returning id into v_id;
    if v_id is null then return jsonb_build_object('ok', false, 'reason', 'duplicate'); end if;
  end if;
  update public.subscriptions set
    retry_count = case when status = 'past_due' then retry_count + 1 else 0 end,
    last_failed_at = case when status = 'past_due' then last_failed_at else now() end,
    status = 'past_due', past_due_reason = p_reason, updated_at = now()
  where user_id = p_user and period_end = (p_expect->>'period_end')::timestamptz and status = p_expect->>'status';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'billing_conflict'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.end_subscription(p_user uuid, p_expect jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.subscriptions
  where user_id = p_user and period_end = (p_expect->>'period_end')::timestamptz and status = p_expect->>'status';
  get diagnostics n = row_count;
  if n = 0 then return false; end if;
  perform public.apply_plan(p_user, 'free');
  return true;
end $$;

-- Only the server may run these (functions are callable by everyone unless taken away).
revoke all on function public.apply_plan(uuid, text) from public, anon, authenticated;
revoke all on function public.charge_period(uuid, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.fail_period(uuid, text, jsonb, text, jsonb) from public, anon, authenticated;
revoke all on function public.end_subscription(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_plan(uuid, text) to service_role;
grant execute on function public.charge_period(uuid, text, text, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.fail_period(uuid, text, jsonb, text, jsonb) to service_role;
grant execute on function public.end_subscription(uuid, jsonb) to service_role;

-- ───────────── 6. "I have paid this" on a public invoice: at most 5 in an hour, kept per visitor
alter table public.invoices add column if not exists client_claim_count int not null default 0;
alter table public.invoices add column if not exists client_claim_window timestamptz;
alter table public.invoices add column if not exists client_claim_visitor text;

-- UNDO NOTE (not run): the added payments/subscriptions columns, the receipt sequence and the unique indexes can be removed with a NEW numbered migration
-- (drop index ...; alter table ... drop column ...). Dropping them loses receipt numbers and idempotency keys already stored: take a backup first.
