-- admin sets a member's password (audited like the other admin actions)
create or replace function public.admin_set_member_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_admin() then raise exception 'not authorized'; end if;
  if length(coalesce(p_password, '')) < 10 then raise exception 'password must be at least 10 characters'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    raise exception 'cannot set an admin password from here';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user;
  if not found then raise exception 'member not found'; end if;
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, changed_fields)
    values (auth.uid(), 'admin', 'member.password_set', 'profile', p_user::text, '{}'::jsonb);
end $$;
revoke all on function public.admin_set_member_password(uuid, text) from public, anon;
grant execute on function public.admin_set_member_password(uuid, text) to authenticated;
