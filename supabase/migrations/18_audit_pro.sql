-- 18_audit_pro.sql — Phase 2: audit log columns, server-side search RPC, append-only guards
-- Additive only. No existing column is altered or dropped; all new columns are nullable
-- or carry a default, so existing inserts (write_audit, triggers) keep working unchanged.

-- 1) Structured fields the audit page needs -----------------------------------
alter table public.audit_logs
  add column if not exists result text not null default 'ok'
    check (result in ('ok','failure')),
  add column if not exists section text,
  add column if not exists description text,
  add column if not exists ip inet,
  add column if not exists user_agent text,
  add column if not exists correlation_id uuid;

comment on column public.audit_logs.result is 'ok | failure — outcome of the audited operation';
comment on column public.audit_logs.section is 'application section, e.g. auth, members, workouts, admin';
comment on column public.audit_logs.correlation_id is 'groups events produced by one request or workflow';

create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor_id);
create index if not exists audit_logs_action_idx on public.audit_logs (action);
create index if not exists audit_logs_result_idx on public.audit_logs (result);

-- 2) Audit rows are append-only for everyone but the deletion workflow ---------
-- No UPDATE policy existed; this trigger also blocks UPDATE/DELETE from any
-- role except service_role, so ordinary application operations cannot rewrite history.
create or replace function public.audit_logs_append_only()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  -- The sanctioned purge path sets app.audit_purge for the transaction; nothing else
  -- may delete or rewrite audit rows. service_role (server-side tooling) is allowed.
  if current_setting('role', true) = 'service_role'
     or current_user = 'postgres'
     or current_setting('app.audit_purge', true) = 'on' then
    return coalesce(new, old);
  end if;
  raise exception 'audit_logs is append-only';
end $function$;

-- The purge workflow keeps its audit trail: it flags the transaction, deletes by date,
-- writes a protected security_deletion_records row, then appends a fresh audit row that
-- describes the deletion (so a routine purge can never erase the record of itself).
create or replace function public.admin_delete_audit_logs(p_before timestamptz, p_reason text)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare n int; who uuid := auth.uid();
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'two-factor verification required'; end if;
  if p_reason is null or length(trim(p_reason)) < 5 then raise exception 'a reason is required'; end if;
  if p_before > now() - interval '7 days' then
    raise exception 'only records older than 7 days may be purged';
  end if;
  perform set_config('app.audit_purge', 'on', true);
  delete from public.audit_logs where created_at < p_before;
  get diagnostics n = row_count;
  perform set_config('app.audit_purge', 'off', true);
  insert into public.security_deletion_records (admin_id, reason, scope, deleted_count)
  values (who, p_reason, jsonb_build_object('table','audit_logs','before',p_before), n);
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, changed_fields, result, section, description)
  values (who, 'admin', 'audit.manual_delete', 'audit_logs',
          jsonb_build_object('deleted', n, 'before', p_before, 'reason', p_reason),
          'ok', 'admin', 'manual audit-log purge');
  return n;
end $function$;

drop trigger if exists audit_logs_append_only_trg on public.audit_logs;
create trigger audit_logs_append_only_trg
  before update or delete on public.audit_logs
  for each row execute function public.audit_logs_append_only();

-- 3) Server-side search with filters, sorting and pagination -------------------
-- Returns one page of rows plus the total count for the same filter set.
create or replace function public.audit_search(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_actor uuid default null,
  p_action text default null,
  p_section text default null,
  p_entity_type text default null,
  p_result text default null,
  p_query text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  lim integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  off integer := greatest(coalesce(p_offset, 0), 0);
  total bigint;
  rows jsonb;
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'two-factor verification required';
  end if;

  with f as (
    select a.*
    from public.audit_logs a
    where (p_from is null or a.created_at >= p_from)
      and (p_to is null or a.created_at <= p_to)
      and (p_actor is null or a.actor_id = p_actor)
      and (p_action is null or a.action = p_action)
      and (p_section is null or a.section = p_section)
      and (p_entity_type is null or a.entity_type = p_entity_type)
      and (p_result is null or a.result = p_result)
      and (p_query is null or p_query = '' or
           a.action ilike '%' || p_query || '%' or
           coalesce(a.entity_type, '') ilike '%' || p_query || '%' or
           coalesce(a.description, '') ilike '%' || p_query || '%' or
           coalesce(a.entity_id, '') ilike '%' || p_query || '%')
  )
  select count(*) into total from f;

  with f as (
    select a.*
    from public.audit_logs a
    where (p_from is null or a.created_at >= p_from)
      and (p_to is null or a.created_at <= p_to)
      and (p_actor is null or a.actor_id = p_actor)
      and (p_action is null or a.action = p_action)
      and (p_section is null or a.section = p_section)
      and (p_entity_type is null or a.entity_type = p_entity_type)
      and (p_result is null or a.result = p_result)
      and (p_query is null or p_query = '' or
           a.action ilike '%' || p_query || '%' or
           coalesce(a.entity_type, '') ilike '%' || p_query || '%' or
           coalesce(a.description, '') ilike '%' || p_query || '%' or
           coalesce(a.entity_id, '') ilike '%' || p_query || '%')
    order by a.created_at desc
    limit lim offset off
  )
  select coalesce(jsonb_agg(to_jsonb(f) order by f.created_at desc), '[]'::jsonb) into rows from f;

  return jsonb_build_object('total', total, 'rows', rows, 'limit', lim, 'offset', off);
end $function$;

revoke all on function public.audit_search(timestamptz,timestamptz,uuid,text,text,text,text,text,integer,integer) from public, anon;
grant execute on function public.audit_search(timestamptz,timestamptz,uuid,text,text,text,text,text,integer,integer) to authenticated;

-- 4) Distinct values for the filter dropdowns --------------------------------
create or replace function public.audit_facets()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'two-factor verification required'; end if;
  return jsonb_build_object(
    'actions', (select coalesce(jsonb_agg(distinct action order by action), '[]'::jsonb) from public.audit_logs),
    'sections', (select coalesce(jsonb_agg(distinct section order by section), '[]'::jsonb) from public.audit_logs where section is not null),
    'entities', (select coalesce(jsonb_agg(distinct entity_type order by entity_type), '[]'::jsonb) from public.audit_logs where entity_type is not null)
  );
end $function$;

revoke all on function public.audit_facets() from public, anon;
grant execute on function public.audit_facets() to authenticated;
