-- 29: one call that answers "is the system healthy?" for the admin overview.
create or replace function public.admin_health()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then raise exception 'second factor required' using errcode = '42501'; end if;

  select jsonb_build_object(
    'errors_24h',   (select count(*) from public.technical_errors where created_at > now() - interval '24 hours'),
    'errors_total', (select count(*) from public.technical_errors),
    'audit_rows',   (select count(*) from public.audit_logs),
    'migrations',   (select count(*) from supabase_migrations.schema_migrations),
    'users',        (select count(*) from auth.users),
    'db_size',      pg_size_pretty(pg_database_size(current_database())),
    'last_backup_at',   (select max(finished_at) from public.backup_metadata where status = 'ok'),
    'last_backup_size', (select pg_size_pretty(max(size_bytes)::bigint) from public.backup_metadata where status = 'ok'),
    'backups_ok',   (select count(*) from public.backup_metadata where status = 'ok')
  ) into result;

  return result;
end;
$$;

revoke all on function public.admin_health() from public;
grant execute on function public.admin_health() to authenticated;
