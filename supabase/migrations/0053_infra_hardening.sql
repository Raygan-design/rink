-- 0053: let a signed-in user delete their own files in the avatars bucket.
-- Before this there was no DELETE policy, so removing an old photo from the browser silently did nothing.
-- Files live in a folder named after the user's id: avatars/<user id>/<file>.
-- Safe to run more than once.

drop policy if exists "avatars owner delete" on storage.objects;
create policy "avatars owner delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Undo: drop policy if exists "avatars owner delete" on storage.objects;
