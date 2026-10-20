-- Security defaults for every environment (staging and production must match,
-- whatever was ticked in the dashboard when each project was created).
--
-- 1. New tables are NOT exposed to the Data API automatically.
--    Every table that the app needs gets an explicit GRANT in its own migration.
-- 2. Row Level Security is switched on automatically for every new table in `public`,
--    as a safety net. A table with RLS and no policy is closed to everyone.

-- 1. Stop automatic grants to the API roles for objects created later in `public`.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;

-- Internal helpers live in a schema the API cannot reach.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 2. Enable RLS on every table created in `public`.
create or replace function private.enable_rls_on_new_tables()
returns event_trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  obj record;
begin
  for obj in
    select object_identity
    from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type = 'table'
      and schema_name = 'public'
  loop
    execute format('alter table %s enable row level security', obj.object_identity);
  end loop;
end;
$$;

drop event trigger if exists twelve_enable_rls_on_new_tables;
create event trigger twelve_enable_rls_on_new_tables
  on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function private.enable_rls_on_new_tables();
