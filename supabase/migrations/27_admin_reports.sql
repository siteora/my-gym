-- 27_admin_reports.sql — one admin-only call that returns real aggregates for a date range.

create or replace function public.admin_reports(p_from date, p_to date)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'two-factor verification required'; end if;
  if p_from is null or p_to is null or p_from > p_to then raise exception 'invalid range'; end if;

  select jsonb_build_object(
    'range', jsonb_build_object('from', p_from, 'to', p_to),
    'totals', jsonb_build_object(
      'members', (select count(*) from public.profiles where role = 'member'),
      'active_members', (select count(distinct owner_id) from public.workout_sessions
                         where status = 'completed' and started_at::date between p_from and p_to),
      'new_members', (select count(*) from public.profiles where created_at::date between p_from and p_to),
      'sessions', (select count(*) from public.workout_sessions
                   where status = 'completed' and started_at::date between p_from and p_to),
      'volume_kg', coalesce((select sum(coalesce(total_volume_kg, 0)) from public.workout_sessions
                             where status = 'completed' and started_at::date between p_from and p_to), 0),
      'invitations_used', (select count(*) from public.invitation_uses where used_at::date between p_from and p_to),
      'support_open', (select count(*) from public.support_tickets where status in ('open', 'in_progress'))
    ),
    'registrations_weekly', coalesce((
      select jsonb_agg(jsonb_build_object('week', w, 'count', c) order by w)
      from (select date_trunc('week', created_at)::date w, count(*) c
            from public.profiles where created_at::date between p_from and p_to group by 1) s), '[]'::jsonb),
    'sessions_weekly', coalesce((
      select jsonb_agg(jsonb_build_object('week', w, 'count', c, 'volume', v) order by w)
      from (select date_trunc('week', started_at)::date w, count(*) c, sum(coalesce(total_volume_kg,0)) v
            from public.workout_sessions
            where status = 'completed' and started_at::date between p_from and p_to group by 1) s), '[]'::jsonb)
  ) into result;

  return result;
end
$function$;

revoke all on function public.admin_reports(date, date) from public, anon;
grant execute on function public.admin_reports(date, date) to authenticated;
