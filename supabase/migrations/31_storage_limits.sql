-- 31: constrain the public exercise-images bucket the way avatars already is.
-- Additive: limits only, no files touched.
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp']
 where id = 'exercise-images'
   and (file_size_limit is null or file_size_limit > 5242880);
