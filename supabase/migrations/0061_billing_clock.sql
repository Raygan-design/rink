-- rink · 0061 billing clock and safer renewals. Safe to run more than once. Run it on staging first, then live.
--
-- 1. plan_of() now knows the date. A plan whose period ended more than 7 days ago counts as Free for every limit the
--    database checks (invoices, forms, clients, templates, fonts, smart rules, history...), even if nobody ran the billing
--    job yet. A plan that was cancelled counts as Free the moment its period is over. accounts.plan is NOT changed by this:
--    it stays what billing last set (the billing job, or opening the dashboard, moves it). Same 7 days as the app (GRACE_DAYS).
-- 2. subscriptions.anchor_day: the day of the month billing started on, so a plan bought on the 31st renews 31 Jan,
--    28 Feb, 31 Mar (and not the 28th for ever after).
-- 3. subscriptions.last_checked_at: the daily job looks at the rows checked longest ago first, so a row that is always
--    skipped can never starve the others.
-- 4. charge_period / fail_period check MORE of the row before they change it: cancel_at_period_end and a waiting plan or
--    period switch. A renewal that started before the person pressed Cancel or picked a downgrade can never undo it
--    (it rolls back, payment included, and the person sees "this was already done"). Old callers that only send
--    period_end, status and plan work as before.

alter table public.subscriptions add column if not exists anchor_day int;
alter table public.subscriptions add column if not exists last_checked_at timestamptz;
do $$ begin
  alter table public.subscriptions add constraint subscriptions_anchor_day_check check (anchor_day is null or anchor_day between 1 and 31);
exception when duplicate_object then null; end $$;
update public.subscriptions set anchor_day = extract(day from period_end at time zone 'UTC')::int where anchor_day is null;
create index if not exists subscriptions_checked on public.subscriptions (last_checked_at nulls first, period_end);

-- ───────────── 1. plan_of with a clock (plpgsql so it reads the table when it runs, not when it is created)
create or replace function public.plan_of(uid uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_plan text; s record;
begin
  select plan into v_plan from public.accounts where user_id = uid;
  v_plan := coalesce(v_plan, 'free');
  select period_end, cancel_at_period_end into s from public.subscriptions where user_id = uid;
  if found then
    if s.period_end + interval '7 days' < now() then return 'free'; end if;
    if s.cancel_at_period_end and s.period_end <= now() then return 'free'; end if;
  end if;
  return v_plan;
end $$;

-- ───────────── 4. charge_period / fail_period with the stricter compare-and-set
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
    insert into public.subscriptions (user_id, plan, period, currency, amount, status, period_end, cancel_at_period_end, method_id, last_failed_at, retry_count, past_due_reason, pending_plan, pending_period, reminder_sent_for, anchor_day, updated_at)
    values (p_user, p_sub->>'plan', p_sub->>'period', p_sub->>'currency', (p_sub->>'amount')::numeric, 'active', (p_sub->>'period_end')::timestamptz, false,
            nullif(p_sub->>'method_id', '')::uuid, null, 0, null, null, null, null,
            coalesce(nullif(p_sub->>'anchor_day', '')::int, extract(day from (p_sub->>'period_end')::timestamptz at time zone 'UTC')::int), now())
    on conflict (user_id) do nothing;
  else
    update public.subscriptions set
      plan = p_sub->>'plan', period = p_sub->>'period', currency = p_sub->>'currency', amount = (p_sub->>'amount')::numeric,
      status = 'active', period_end = (p_sub->>'period_end')::timestamptz, cancel_at_period_end = false,
      method_id = coalesce(nullif(p_sub->>'method_id', '')::uuid, method_id), last_failed_at = null, retry_count = 0, past_due_reason = null,
      pending_plan = p_sub->>'pending_plan', pending_period = p_sub->>'pending_period', reminder_sent_for = null,
      anchor_day = coalesce(nullif(p_sub->>'anchor_day', '')::int, anchor_day), updated_at = now()
    where user_id = p_user and period_end = (p_expect->>'period_end')::timestamptz and status = p_expect->>'status' and plan = p_expect->>'plan'
      and (not (p_expect ? 'cancel_at_period_end') or cancel_at_period_end is not distinct from (p_expect->>'cancel_at_period_end')::boolean)
      and (not (p_expect ? 'pending_plan') or pending_plan is not distinct from (p_expect->>'pending_plan'))
      and (not (p_expect ? 'pending_period') or pending_period is not distinct from (p_expect->>'pending_period'));
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'billing_conflict'; end if; -- rolls back the payment above too

  perform public.apply_plan(p_user, p_sub->>'plan');
  return jsonb_build_object('ok', true, 'payment_id', v_id, 'receipt_no', v_no);
end $$;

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
  where user_id = p_user and period_end = (p_expect->>'period_end')::timestamptz and status = p_expect->>'status'
    and (not (p_expect ? 'cancel_at_period_end') or cancel_at_period_end is not distinct from (p_expect->>'cancel_at_period_end')::boolean)
    and (not (p_expect ? 'pending_plan') or pending_plan is not distinct from (p_expect->>'pending_plan'))
    and (not (p_expect ? 'pending_period') or pending_period is not distinct from (p_expect->>'pending_period'));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'billing_conflict'; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.charge_period(uuid, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.fail_period(uuid, text, jsonb, text, jsonb) from public, anon, authenticated;
grant execute on function public.charge_period(uuid, text, text, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.fail_period(uuid, text, jsonb, text, jsonb) to service_role;

-- UNDO NOTE (not run): plan_of back to 0004's one-line version (select coalesce((select plan from accounts ...), 'free')); charge_period and
-- fail_period back to the 0045 versions; the two new columns and the index can be dropped in a new numbered migration.
