-- The public pictures bucket had no size limit and no allowed file types, so anyone signed in could put any file in it
-- straight from the browser. Now: pictures only, at most 5 MB (the app itself stops at 4 MB).
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'avatars';
