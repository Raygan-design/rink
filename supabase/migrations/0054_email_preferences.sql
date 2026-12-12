-- Email preferences (Settings → Notifications).
-- One small JSON object on the owner's page, like {"billing_receipts": false, "form_answers": false}.
-- Empty means "use the defaults" (see src/lib/email-prefs.ts). The existing "own page" policy on public.pages
-- already limits reads and writes to the owner, so no policy changes are needed. Safe to run twice.
alter table public.pages add column if not exists email_prefs jsonb not null default '{}'::jsonb;

-- Undo (only if you must): alter table public.pages drop column if exists email_prefs;
