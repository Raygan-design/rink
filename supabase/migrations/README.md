# Database migrations

Each file is one change to the database, run in number order in the Supabase SQL editor. The owner (or the assistant, in Chrome) runs new files by hand; nothing runs them automatically.

## Rules

- A new change is a **new numbered file** (the next free number). Never edit a file that has already been run: the database would then differ from the files.
- Write them so running twice does no harm (`if not exists`, `create or replace`, `drop ... if exists`).

## Numbering gaps

0041, 0043 and 0044 do not exist. Those numbers were skipped (work that was dropped or merged into a neighbouring file before it was ever run). Nothing is missing: the files that do exist are complete. Check the folder for any other gap before assuming one is a mistake.

## Rolling back

There is no automatic "undo". Pick one:

1. **Small mistake**: write a new numbered migration that reverses it (drop the column, restore the old function). The newest risky files (0040 to 0048) have an "UNDO NOTE" comment at the end saying what the reverse is.
2. **Data lost or badly changed**: restore from a Supabase backup (Project, Database, Backups; point-in-time restore if switched on), then re-run the migrations after that point if still wanted.

Always take a backup before dropping a column or table.
