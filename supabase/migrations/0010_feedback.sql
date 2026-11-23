-- Feedback from the "Send feedback" button inside the dashboard.
-- Each row is one message from a logged-in person. They can add rows and nobody can read them
-- through the app: you read them in Supabase (Table editor, "feedback").
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('idea', 'problem', 'love', 'other')),
  message    text not null check (char_length(message) between 3 and 2000),
  screen     text,
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_idx on public.feedback(created_at desc);
alter table public.feedback enable row level security;
drop policy if exists "feedback: send your own" on public.feedback;
create policy "feedback: send your own" on public.feedback for insert to authenticated with check (user_id = (select auth.uid()));
