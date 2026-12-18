# Go-live checklist: plan limits (migrations 0056 to 0066)

In plain words. Nothing here is run by itself: the owner (or the assistant in Chrome, with the owner watching) runs each SQL block in the Supabase SQL editor of the **live** project (`qwpekudkjisuptjqwzfz`). Passwords, codes and keys are only ever typed by the owner.

**The one rule:** the database flag `app_flags.plan_limits` is THE switch. The Vercel setting `PLAN_LIMITS_ON` is only a fallback for when the app cannot read the flag. Always switch the **database first**, then the Vercel setting, and when rolling back do the **Vercel setting first**, then the database.

**Never re-run an old migration file alone.** Old files put old function versions back. If it happens by mistake, run `0064_reassert_plan_functions.sql` (the only file that is safe to run again).

---

## 0. Before anything: read-only checks on live

Run each query. Write the numbers down. Nothing changes.

```sql
-- a) Smart rules with the wrong shape. EXPECT: 0 rows.
select owner from pages
where exists (select 1 from jsonb_array_elements(smart_rules) e where jsonb_typeof(e->'enabled') is distinct from 'boolean');

-- b) Accounts still on the old 'studio' plan (they count as Pro). Just a number to know.
select count(*) as studio_accounts from accounts where plan = 'studio';

-- c) Free or Starter accounts that have switched-on smart rules (these get paused when the switch goes on).
select a.plan, count(*) as accounts
from pages p join accounts a on a.user_id = p.owner
where a.plan in ('free','starter')
  and exists (select 1 from jsonb_array_elements(p.smart_rules) e where e->>'enabled' = 'true')
group by a.plan;

-- d) Free accounts that already have invoices, forms or clients (they keep them; they just cannot add more).
select
  (select count(distinct i.owner) from invoices i join accounts a on a.user_id = i.owner where a.plan = 'free') as free_with_invoices,
  (select count(distinct f.owner) from forms f join accounts a on a.user_id = f.owner where a.plan = 'free') as free_with_forms,
  (select count(distinct c.owner) from invoice_clients c join accounts a on a.user_id = c.owner where a.plan = 'free') as free_with_clients;

-- e) Nothing from the plan files is on live yet. EXPECT: app_flags_table = null (before 0056).
select to_regclass('public.app_flags') as app_flags_table, to_regprocedure('public.plans_on()') as plans_on_fn;
```

If (a) returns any row, stop and tell the assistant: those pages need their rules fixed before 0058.
If (c) is more than zero, people will be warned before the switch (owner decision: "Warn them first"). Send the warning before step 6.

## 1. Backup first

The owner is not upgrading Supabase, so do not count on automatic backups. Check what exists: Supabase dashboard, Project, Database, Backups. On the free plan there is usually **no** downloadable backup. So export these tables yourself (Table editor, the table, Export, CSV) and keep them in a safe folder:

`accounts`, `pages`, `blocks`, `invoices`, `invoice_clients`, `forms`, `form_responses`, `subscriptions`, `payments`, `payment_methods`.

The migrations do not delete anything, so the export is for safety only. Also keep a copy of the three function bodies you are about to replace: run `select pg_get_functiondef('public.limit_of(text,text)'::regprocedure);` and save the text (it is the old, pre-0056 version).

## 2. Run the migrations once, in order, with the switch OFF

Run **0056, 0057, 0058, 0059, 0060, 0061, 0062, 0063, 0064, 0065, 0066**. One at a time, each file complete, in the SQL editor. Do not skip, do not repeat. After each one, run its check.

Before the first one, make sure the flag is off. After 0056 it is created off; confirm:

```sql
select key, on_ from app_flags;   -- EXPECT: plan_limits | false
```

### After 0056
```sql
select count(*) from pg_trigger where tgname in ('invoice_plan_limit','form_plan_limit','answer_plan_limit','client_plan_limit') and not tgisinternal;  -- 4 (answers goes in 0057)
select proname from pg_proc where proname in ('plans_on','limit_of','enforce_invoice_limit','enforce_form_limit','enforce_client_limit') and pronamespace = 'public'::regnamespace order by 1;  -- 5 rows
select on_ from app_flags where key = 'plan_limits';  -- false
```
### After 0057
```sql
select count(*) from pg_trigger where tgname = 'answer_plan_limit';                 -- 0 (answers are unlimited)
select to_regclass('public.invoice_usage');                                           -- invoice_usage
```
### After 0058
```sql
select tgname from pg_trigger where tgname in ('guard_block_plan','guard_page_plan','smart_rule_limit','reapply_plans_on_flag','guard_invoice_created') and not tgisinternal order by 1;  -- 5 rows
select proname from pg_proc where proname in ('rank_of','working_rules','rules_shape_ok','stats_guard','page_stats_range_raw','link_stats_range_raw') and pronamespace = 'public'::regnamespace order by 1;  -- 6 rows
```
### After 0059 and 0060
```sql
select position('tip' in pg_get_functiondef('public.guard_block_plan()'::regprocedure)) = 0 as tip_is_free,
       position('whatsapp' in pg_get_functiondef('public.guard_block_plan()'::regprocedure)) = 0 as whatsapp_is_free;  -- true, true
```
### After 0061, 0062, 0063
Each file's own header lists what it adds. Check that it ran without an error message and that the functions it names exist (the assistant adds the exact lines here once the three files are final).
### After 0064 (it also holds the 0065 QR lock; final check, run it twice to prove it is safe to repeat)
```sql
select tgname from pg_trigger where tgname in ('invoice_plan_limit','form_plan_limit','client_plan_limit','guard_block_plan','guard_page_plan','smart_rule_limit','reapply_plans_on_flag','guard_invoice_created') and not tgisinternal order by 1;  -- all 8 present
select count(*) from pg_trigger where tgname = 'answer_plan_limit';  -- 0
select proname from pg_proc where proname = 'enforce_answer_limit' and pronamespace = 'public'::regnamespace;  -- no rows
select on_ from app_flags where key = 'plan_limits';  -- still false
```

### After 0066 (limits count per plan cycle: invoices SENT, forms PUBLISHED)
```sql
select proname from pg_proc where proname in ('count_first_send','send_usage_of','my_send_usage','limit_window','count_invoice_send') and pronamespace = 'public'::regnamespace order by 1;  -- 5 rows
select tgname from pg_trigger where tgname in ('invoice_send_count_trg','invoice_plan_limit','form_plan_limit') and not tgisinternal order by 1;  -- 3 rows
select count(*) from public.invoices where sent_at is not null and counted_at is null;  -- 0 (older sent invoices are marked as not counted)
select on_ from app_flags where key = 'plan_limits';  -- still false
```
Counting starts at zero when the switch goes on: what was sent or published before does not use a slot. New forms now start as drafts. After the flip, as a Starter test account: send 10 invoices (the 11th says it is full and shows when slots come back), make 10 drafts (the 11th is refused), publish 4 forms.

### After 0065 (Free has no QR numbers)
```sql
select proname from pg_proc where proname in ('strip_qr_json','qr_locked') and pronamespace = 'public'::regnamespace order by 1;  -- 2 rows
select position('qr_locked' in pg_get_functiondef('public.page_stats_range(uuid,date,date,text,jsonb)'::regprocedure)) > 0 as range_locked,
       position('qr_locked' in pg_get_functiondef('public.link_stats(uuid,integer,text)'::regprocedure)) > 0 as link_locked;  -- true, true
select on_ from app_flags where key = 'plan_limits';  -- still false
```
After the flip (step 6), as a Free test account: the stats screens show no QR scans and no "QR code" source. Starter and Pro still see them.

## 3. Deploy with `PLAN_LIMITS_ON` unset
Push `staging` then (when the owner says go) `main`. In Vercel, make sure `PLAN_LIMITS_ON` is **not set** (and `ENABLE_TEST_PAYMENTS` is not set on Production). With the flag off, everything behaves as it did before. Run `npm run typecheck` and `npm run build` first.

## 4. Click through (flag still off, nothing should have changed)
Log in with a test account and check: page editor saves, a link, a short link, Insights, Invoices (make, send, mark paid), Forms (make, answer), Settings, public page, a client invoice link. Any new error here means stop and use the rollback below.

## 5. Warn people (smart rules)
If check 0(c) showed Free or Starter accounts with smart rules on, send the notice first: those rules are **paused** (not deleted) when the switch goes on.

## 6. Flip: database first, then Vercel
1. Database (SQL editor): `update public.app_flags set on_ = true where key = 'plan_limits';`
   Check: `select on_ from app_flags where key = 'plan_limits';` = true. Free and Starter smart rules over the limit are paused at once.
2. Vercel: set `PLAN_LIMITS_ON=1` (Production), redeploy.
3. Within a minute the app and the database agree. If the app logs "The plan switches disagree", one side is not set: fix it.

## 7. Watch for 10 minutes
Vercel logs and Sentry: look for `[plans]` lines, `plan_limit`, `plan_feature`, `stats query failed`, and any 500. Open the dashboard as a Free test account and as a Starter test account. Expected: Free sees locked Invoices/Forms; Starter sees limits.

## 8. Rollback (newest step first)
1. Vercel: remove `PLAN_LIMITS_ON`, redeploy. (The app now follows the database flag; this only removes the fallback.)
2. Database: `update public.app_flags set on_ = false where key = 'plan_limits';` Everything is open again; nothing was deleted. Paused smart rules stay paused (switch them back on by hand if needed).
3. If a migration itself was wrong: do not re-run old files. Write a new numbered migration that fixes it, or use the UNDO note at the end of 0056, 0057 or 0058 (newest first). If an old file was run alone by mistake, run 0064.
4. Last resort (data harmed): restore from your own export (step 1).
