-- 26_challenges.sql — progress on a personal challenge comes from real rows, not typing.
-- The table already had goal_type values; nothing computed current_value from activity.

create or replace function public.my_challenges()
returns table (
  id uuid, title text, goal_type text, target_value numeric, current_value numeric,
  start_date date, end_date date, status text, created_at timestamptz
)
language sql
stable
security definer
set search_path to 'public'
as $function$
  with mine as (
    select c.* from public.personal_challenges c where c.owner_id = auth.uid()
  )
  select
    m.id, m.title, m.goal_type, m.target_value,
    case m.goal_type
      when 'sessions' then (
        select count(*)::numeric from public.workout_sessions s
        where s.owner_id = m.owner_id and s.status = 'completed'
          and s.started_at::date >= m.start_date
          and (m.end_date is null or s.started_at::date <= m.end_date)
      )
      when 'volume' then coalesce((
        select sum(coalesce(s.total_volume_kg, 0)) from public.workout_sessions s
        where s.owner_id = m.owner_id and s.status = 'completed'
          and s.started_at::date >= m.start_date
          and (m.end_date is null or s.started_at::date <= m.end_date)
      ), 0)
      when 'water' then coalesce((
        select sum(w.amount_ml)::numeric from public.water_logs w
        where w.owner_id = m.owner_id
          and w.log_date >= m.start_date
          and (m.end_date is null or w.log_date <= m.end_date)
      ), 0)
      when 'consistency' then (
        select count(distinct s.started_at::date)::numeric from public.workout_sessions s
        where s.owner_id = m.owner_id and s.status = 'completed'
          and s.started_at::date >= m.start_date
          and (m.end_date is null or s.started_at::date <= m.end_date)
      )
      else m.current_value
    end as current_value,
    m.start_date, m.end_date, m.status, m.created_at
  from mine m
  order by m.status = 'active' desc, m.created_at desc;
$function$;

revoke all on function public.my_challenges() from public, anon;
grant execute on function public.my_challenges() to authenticated;

-- custom challenges keep a manual value, so the member needs a way to set it
create or replace function public.set_challenge_progress(p_id uuid, p_value numeric)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not exists (select 1 from public.personal_challenges where id = p_id and owner_id = auth.uid()) then
    raise exception 'not authorized';
  end if;
  if not public.second_factor_ok() then
    raise exception 'two-factor verification required';
  end if;
  update public.personal_challenges
     set current_value = greatest(coalesce(p_value, 0), 0),
         status = case when greatest(coalesce(p_value, 0), 0) >= target_value and status = 'active'
                       then 'completed' else status end
   where id = p_id;
end
$function$;

revoke all on function public.set_challenge_progress(uuid, numeric) from public, anon;
grant execute on function public.set_challenge_progress(uuid, numeric) to authenticated;
