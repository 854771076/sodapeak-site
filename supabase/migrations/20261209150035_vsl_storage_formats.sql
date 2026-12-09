-- Keep the existing bucket's size limit, public setting and RLS boundary.
-- Only the trusted import script writes these video/font object types.
update storage.buckets
set allowed_mime_types = (
  select array_agg(distinct mime)
  from unnest(coalesce(allowed_mime_types, array[]::text[]) ||
    array['video/mp2t','application/vnd.apple.mpegurl','font/woff2']) as mime
)
where id = 'sodapeak-public';
