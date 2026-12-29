-- 21_notifications.sql — in-app notifications that are actually produced by real events.
-- The notifications table already existed but nothing ever wrote to it, so the bell had
-- nothing to show. This adds the producer (a completed session) and respects the member's
-- in-app preference.

create or replace function public.notify_session_completed()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  prefs public.notification_preferences;
  vol numeric;
begin
  if new.status <> 'completed' or coalesce(old.status, '') = 'completed' then
    return new;
  end if;

  select * into prefs from public.notification_preferences where user_id = new.owner_id;
  if found and prefs.channel_in_app is false then
    return new;
  end if;

  vol := coalesce(new.total_volume_kg, 0);
  insert into public.notifications (user_id, kind, title, body, data)
  values (
    new.owner_id,
    'workout_completed',
    'جلسة مكتملة',
    coalesce(nullif(new.name, ''), 'جلسة تدريب') || ' — ' || round(vol)::text || ' kg',
    jsonb_build_object('session_id', new.id, 'volume_kg', vol)
  );
  return new;
end
$function$;

drop trigger if exists session_completed_notify on public.workout_sessions;
create trigger session_completed_notify
  after insert or update of status on public.workout_sessions
  for each row execute function public.notify_session_completed();

-- Personal records: announce a new best when one is inserted.
create or replace function public.notify_personal_record()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  prefs public.notification_preferences;
  ex_name text;
begin
  select * into prefs from public.notification_preferences where user_id = new.owner_id;
  if found and (prefs.channel_in_app is false or prefs.personal_record_alerts is false) then
    return new;
  end if;

  select coalesce(name_ar, name_en) into ex_name from public.exercises where id = new.exercise_id;
  insert into public.notifications (user_id, kind, title, body, data)
  values (
    new.owner_id,
    'personal_record',
    'رقم قياسي جديد',
    coalesce(ex_name, 'تمرين') || ' — ' || coalesce(round(new.value)::text, '') || ' ' || coalesce(new.unit, ''),
    jsonb_build_object('exercise_id', new.exercise_id, 'record_id', new.id)
  );
  return new;
end
$function$;

drop trigger if exists personal_record_notify on public.personal_records;
create trigger personal_record_notify
  after insert on public.personal_records
  for each row execute function public.notify_personal_record();
