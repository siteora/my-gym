-- 25_achievements.sql — award the seeded achievements from real activity.
-- The achievements table already had six rows; nothing ever granted them.

create or replace function public.award_achievements(p_user uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  sessions int;
  prs int;
  water_days int;
  plans int;
begin
  select count(*) into sessions from public.workout_sessions where owner_id = p_user and status = 'completed';
  select count(*) into prs from public.personal_records where owner_id = p_user;
  select count(distinct log_date) into water_days from public.water_logs where owner_id = p_user;
  select count(*) into plans from public.workout_plans where owner_id = p_user;

  insert into public.user_achievements (user_id, achievement_id)
  select p_user, a.id
  from public.achievements a
  where (a.code = 'first_workout' and sessions >= 1)
     or (a.code = 'consistency_10' and sessions >= 10)
     or (a.code = 'pr_hunter' and prs >= 5)
     or (a.code = 'hydration' and water_days >= 7)
     or (a.code = 'plan_builder' and plans >= 1)
  on conflict (user_id, achievement_id) do nothing;
end
$function$;

create or replace function public.award_achievements_trg()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  -- Tables differ: sessions/records/water use owner_id, plans use owner_id too, but
  -- reading the row as jsonb keeps the trigger valid for every table it is attached to.
  perform public.award_achievements(
    coalesce((to_jsonb(new) ->> 'owner_id')::uuid, (to_jsonb(new) ->> 'user_id')::uuid));
  return new;
end
$function$;

drop trigger if exists achievements_after_session on public.workout_sessions;
create trigger achievements_after_session after insert or update of status on public.workout_sessions
  for each row execute function public.award_achievements_trg();

drop trigger if exists achievements_after_pr on public.personal_records;
create trigger achievements_after_pr after insert on public.personal_records
  for each row execute function public.award_achievements_trg();

drop trigger if exists achievements_after_water on public.water_logs;
create trigger achievements_after_water after insert on public.water_logs
  for each row execute function public.award_achievements_trg();

drop trigger if exists achievements_after_plan on public.workout_plans;
create trigger achievements_after_plan after insert on public.workout_plans
  for each row execute function public.award_achievements_trg();
