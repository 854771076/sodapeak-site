-- Application-scoped objects only. Never reset this shared database.
begin;
create schema sodapeak;
create schema sodapeak_private;
revoke all on schema sodapeak_private from public, anon, authenticated;
grant usage on schema sodapeak to anon, authenticated, service_role;
grant usage on schema sodapeak_private to authenticated, service_role;

create table sodapeak.admin_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table sodapeak.admin_members enable row level security;
create policy member_reads_self on sodapeak.admin_members for select to authenticated using (user_id = (select auth.uid()));
grant select on sodapeak.admin_members to authenticated;
grant all on sodapeak.admin_members to service_role;

create function sodapeak_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from sodapeak.admin_members where user_id = (select auth.uid()) and enabled
  );
$$;
revoke all on function sodapeak_private.is_admin() from public, anon, authenticated;
grant execute on function sodapeak_private.is_admin() to authenticated, service_role;

create table sodapeak.pages (
  id text primary key,
  path text not null unique check (path ~ '^/[a-z0-9/-]*$' and path not like '/admin%' and path not like '/api%'),
  title text not null check (length(title) between 1 and 300),
  description text not null default '',
  html text not null check (length(html) <= 500000),
  position integer not null default 0,
  updated_at timestamptz not null default now()
);
create table sodapeak.content (
  id text primary key,
  category text not null,
  label text not null,
  fields jsonb not null default '{}' check (jsonb_typeof(fields) = 'object'),
  position integer not null default 0,
  updated_at timestamptz not null default now()
);
create table sodapeak.media (
  id text primary key,
  name text not null,
  alt text not null default '',
  mime_type text not null,
  size bigint not null default 0 check (size >= 0 and size <= 10485760),
  public_path text,
  private_path text,
  created_at timestamptz not null default now()
);
create table sodapeak.site_state (
  id text primary key check (id = 'published'),
  revision integer not null default 0,
  payload jsonb not null,
  published_at timestamptz not null default now()
);
create table sodapeak.releases (
  id bigint generated always as identity primary key,
  revision integer not null unique,
  payload jsonb not null,
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now()
);
create table sodapeak.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  resource text not null,
  record_id text,
  action text not null,
  created_at timestamptz not null default now()
);

create function sodapeak_private.touch_updated() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
revoke all on function sodapeak_private.touch_updated() from public;
create trigger pages_updated before update on sodapeak.pages for each row execute function sodapeak_private.touch_updated();
create trigger content_updated before update on sodapeak.content for each row execute function sodapeak_private.touch_updated();

create function sodapeak_private.audit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into sodapeak.audit_logs(actor_id, resource, record_id, action)
    values(auth.uid(), tg_table_name, coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id'), lower(tg_op));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function sodapeak_private.audit_change() from public, anon, authenticated;

do $$
declare tbl text;
begin
  foreach tbl in array array['pages','content','media','site_state','releases','audit_logs'] loop
    execute format('alter table sodapeak.%I enable row level security', tbl);
    execute format('create policy admin_read on sodapeak.%I for select to authenticated using ((select sodapeak_private.is_admin()))', tbl);
    execute format('grant select on sodapeak.%I to authenticated', tbl);
    execute format('grant all on sodapeak.%I to service_role', tbl);
  end loop;
  foreach tbl in array array['pages','content','media','site_state','releases'] loop
    execute format('create policy admin_insert on sodapeak.%I for insert to authenticated with check ((select sodapeak_private.is_admin()))', tbl);
    execute format('grant insert on sodapeak.%I to authenticated', tbl);
  end loop;
  foreach tbl in array array['pages','content','media','site_state'] loop
    execute format('create policy admin_update on sodapeak.%I for update to authenticated using ((select sodapeak_private.is_admin())) with check ((select sodapeak_private.is_admin()))', tbl);
    execute format('grant update on sodapeak.%I to authenticated', tbl);
    execute format('create trigger audit_changes after insert or update or delete on sodapeak.%I for each row execute function sodapeak_private.audit_change()', tbl);
  end loop;
  foreach tbl in array array['content','media'] loop
    execute format('create policy admin_delete on sodapeak.%I for delete to authenticated using ((select sodapeak_private.is_admin()))', tbl);
    execute format('grant delete on sodapeak.%I to authenticated', tbl);
  end loop;
end;
$$;
grant select on sodapeak.site_state to anon;
create policy published_site_public on sodapeak.site_state for select to anon, authenticated using (id = 'published');
grant usage, select on all sequences in schema sodapeak to authenticated, service_role;
create index content_category_position on sodapeak.content(category, position);
create index audit_created_at on sodapeak.audit_logs(created_at desc);

create function sodapeak.publish_site(expected_revision integer) returns integer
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
    'media', (select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at), '[]'::jsonb) from sodapeak.media m),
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
revoke all on function sodapeak.publish_site(integer) from public, anon;
grant execute on function sodapeak.publish_site(integer) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('sodapeak-public','sodapeak-public',true,10485760,array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml']),
  ('sodapeak-private','sodapeak-private',false,10485760,array['image/png','image/jpeg','image/webp','image/gif']);

create policy sodapeak_admin_storage_read on storage.objects for select to authenticated
  using (bucket_id in ('sodapeak-public','sodapeak-private') and (select sodapeak_private.is_admin()));
create policy sodapeak_admin_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('sodapeak-public','sodapeak-private') and (storage.foldername(name))[1]='site' and (select sodapeak_private.is_admin()));
create policy sodapeak_admin_storage_update on storage.objects for update to authenticated
  using (bucket_id in ('sodapeak-public','sodapeak-private') and (storage.foldername(name))[1]='site' and (select sodapeak_private.is_admin()))
  with check (bucket_id in ('sodapeak-public','sodapeak-private') and (storage.foldername(name))[1]='site' and (select sodapeak_private.is_admin()));
create policy sodapeak_admin_storage_delete on storage.objects for delete to authenticated
  using (bucket_id in ('sodapeak-public','sodapeak-private') and (storage.foldername(name))[1]='site' and (select sodapeak_private.is_admin()));
-- Shared projects may already have permissive storage policies. Restrictive policies
-- prevent those policies from accidentally granting access to this application's buckets.
create policy sodapeak_storage_isolation on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('sodapeak-public','sodapeak-private') or (select sodapeak_private.is_admin()))
  with check (bucket_id not in ('sodapeak-public','sodapeak-private') or (select sodapeak_private.is_admin()));
create policy sodapeak_storage_anon_isolation on storage.objects as restrictive for all to anon
  using (bucket_id not in ('sodapeak-public','sodapeak-private'))
  with check (bucket_id not in ('sodapeak-public','sodapeak-private'));
commit;
