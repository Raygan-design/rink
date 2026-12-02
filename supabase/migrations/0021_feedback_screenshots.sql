-- Screenshots on feedback: the "Send feedback" window can carry up to 3 pictures.
-- The pictures sit in a private storage folder ("feedback"). Only the server (with the service key) puts them
-- there; nobody can read them through the app. You see them in Supabase (Storage, "feedback"), and they also come
-- attached to the feedback email.
alter table public.feedback add column if not exists screenshots text[] not null default '{}';
alter table public.feedback drop constraint if exists feedback_screenshots_max;
alter table public.feedback add constraint feedback_screenshots_max check (cardinality(screenshots) <= 3);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback', 'feedback', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
