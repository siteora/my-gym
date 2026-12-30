-- 30: record sign-ins and profile changes in the audit log.
-- Additive: new triggers only, no table or policy changes.
-- Note: failed sign-in attempts cannot be captured from the database — GoTrue
-- rejects them before any row is written. That needs an auth hook (paid plan).

create or replace function public.audit_signin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at then
    insert into public.audit_logs (actor_id, actor_role, action, section, result, description, entity_type, entity_id)
    values (
      new.id,
      coalesce((select p.role from public.profiles p where p.id = new.id), 'member'),
      'auth.signin', 'auth', 'ok', 'signed in', 'user', new.id::text
    );
  end if;
  return new;
end $$;

drop trigger if exists audit_signin_trg on auth.users;
create trigger audit_signin_trg
  after update on auth.users
  for each row execute function public.audit_signin();

create or replace function public.audit_profile_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare changed jsonb := '{}'::jsonb;
begin
  if new.full_name is distinct from old.full_name then changed := changed || jsonb_build_object('full_name', new.full_name); end if;
  if new.gender   is distinct from old.gender   then changed := changed || jsonb_build_object('gender', new.gender); end if;
  if new.status   is distinct from old.status   then changed := changed || jsonb_build_object('status', new.status); end if;
  if new.role     is distinct from old.role     then changed := changed || jsonb_build_object('role', new.role); end if;

  if changed <> '{}'::jsonb then
    insert into public.audit_logs (actor_id, actor_role, action, section, result, description, entity_type, entity_id, changed_fields)
    values (
      auth.uid(), coalesce((select p.role from public.profiles p where p.id = auth.uid()), 'system'),
      'profile.update', 'members', 'ok', 'profile fields changed', 'profile', new.id::text, changed
    );
  end if;
  return new;
end $$;

drop trigger if exists audit_profile_change_trg on public.profiles;
create trigger audit_profile_change_trg
  after update on public.profiles
  for each row execute function public.audit_profile_change();
