-- Account deletion now waits 14 days (December 2026). Run in the Supabase SQL editor. Safe to run twice.
-- "Delete my account" only sets this date: the page disappears at once, the owner can still log in and press
-- "Keep my account" for 14 days, and a daily job (/api/cron/purge-deleted) removes everything after that.
alter table public.pages add column if not exists delete_requested_at timestamptz;
