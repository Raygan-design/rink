# Database migrations

Each file is one change to the database, run in number order in the Supabase SQL editor. The owner (or the assistant, in Chrome) runs new files by hand; nothing runs them automatically.

## Rules

- A new change is a **new numbered file** (the next free number). Never edit a file that has already been run: the database would then differ from the files.
- Write them so running twice does no harm (`if not exists`, `create or replace`, `drop ... if exists`).

## The plan limits files (0056 to 0066): RUN ONCE, IN ORDER, NEVER ALONE

These files belong together. Run them one time each, in number order, with the plan switch OFF (`app_flags.plan_limits = false`), then check, then switch on (see `docs/go-live-checklist.md`).

- **Why never alone:** several files re-create the same function (`limit_of`, `guard_block_plan`, `enforce_invoice_limit`, `enforce_form_limit`, `enforce_client_limit`, the answers trigger, ...). Running an old file again by itself silently replaces the newer version with the older one, and nothing complains. Example: running 0058 again after 0060 brings back the Tip jar and WhatsApp locks.
- **The one safe file:** `0064_reassert_plan_functions.sql` re-creates the final version of every plan function and trigger and drops the old answers limit. It also holds the 0065 QR lock and the 0066 send counting. It can be run again at any time, and it is the repair if an old file was run by mistake.
- **Mistake rule:** if an old plan file was run alone, run 0064 straight after.
- The switch: `select on_ from public.app_flags where key = 'plan_limits';` (false = nothing is limited).

## Numbering gaps

0041, 0043 and 0044 do not exist. Those numbers were skipped (work that was dropped or merged into a neighbouring file before it was ever run). Nothing is missing: the files that do exist are complete. Check the folder for any other gap before assuming one is a mistake.

## Rolling back

There is no automatic "undo". Pick one:

1. **Small mistake**: write a new numbered migration that reverses it (drop the column, restore the old function). The newest risky files (0040 to 0048, and 0056 to 0058) have an "UNDO NOTE" comment at the end saying what the reverse is.
2. **Data lost or badly changed**: restore from a Supabase backup (Project, Database, Backups; point-in-time restore if switched on), then re-run the migrations after that point if still wanted.

Always take a backup before dropping a column or table.
