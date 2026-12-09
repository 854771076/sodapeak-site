-- Publish only media that is already public. Never expose private draft metadata.
create or replace function sodapeak.publish_site(expected_revision integer) returns integer
language plpgsql security invoker set search_path = '' as $$
declare current_revision integer; next_revision integer; site_payload jsonb;
begin
  if not sodapeak_private.is_admin() then raise exception 'Project administrator required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('sodapeak_publish'));
  select revision into current_revision from sodapeak.site_state where id = 'published' for update;
  current_revision := coalesce(current_revision, 0);
  if current_revision <> expected_revision then raise exception 'Published revision changed. Refresh before publishing.' using errcode = '40001'; end if;
  if not exists(select 1 from sodapeak.pages where path='/') then raise exception 'Homepage required'; end if;
  select jsonb_build_object(
    'pages', (select coalesce(jsonb_agg(to_jsonb(p) order by p.position), '[]'::jsonb) from sodapeak.pages p),
    'content', (select coalesce(jsonb_agg(to_jsonb(c) order by c.position), '[]'::jsonb) from sodapeak.content c),
    'media', (select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at), '[]'::jsonb) from sodapeak.media m where m.public_path is not null),
    'capturedAt', now()
  ) into site_payload;
  -- Object locations in the private bucket must not be part of the public snapshot.
  site_payload := jsonb_set(site_payload, '{media}', (select coalesce(jsonb_agg(item - 'private_path'), '[]'::jsonb) from jsonb_array_elements(site_payload->'media') item));
  next_revision := current_revision + 1;
  insert into sodapeak.site_state(id, revision, payload, published_at)
    values ('published', next_revision, site_payload, now())
    on conflict(id) do update set revision=excluded.revision, payload=excluded.payload, published_at=excluded.published_at;
  insert into sodapeak.releases(revision,payload,published_by) values(next_revision,site_payload,auth.uid());
  return next_revision;
end;
$$;
