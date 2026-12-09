-- Append only: preserve every schema already exposed on the shared instance.
do $$
declare existing text;
begin
  select substring(value from length('pgrst.db_schemas=') + 1) into existing
    from pg_roles r cross join lateral unnest(r.rolconfig) value
    where r.rolname='authenticator' and value like 'pgrst.db_schemas=%';
  if existing is null then
    raise exception 'No explicit shared schema list found. Read current Data API settings before exposing sodapeak.';
  end if;
  if not ('sodapeak'=any(regexp_split_to_array(existing, '\s*,\s*'))) then
    execute format('alter role authenticator set pgrst.db_schemas = %L', existing || ', sodapeak');
  end if;
end;
$$;
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
