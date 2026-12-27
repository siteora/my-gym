-- Two audiences: gender on the profile (chosen once at first sign-in, changeable in settings),
-- and an audience on every shared split template so men and women land on their own program.
alter table public.profiles add column if not exists gender text;
alter table public.profiles drop constraint if exists profiles_gender_chk;
alter table public.profiles add constraint profiles_gender_chk check (gender is null or gender in ('male','female'));

alter table public.split_templates add column if not exists audience text not null default 'male';
alter table public.split_templates drop constraint if exists split_templates_audience_chk;
alter table public.split_templates add constraint split_templates_audience_chk check (audience in ('male','female','all'));

create index if not exists split_templates_audience_idx on public.split_templates(audience, is_shared, enabled);

-- A member can set their own gender, once set it can still be changed by them (people pick wrong).
create or replace function public.set_my_gender(p_gender text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_gender not in ('male','female') then raise exception 'bad gender'; end if;
  update public.profiles set gender = p_gender where id = auth.uid();
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, changed_fields)
    values (auth.uid(), 'member', 'member.gender_set', 'profile', auth.uid()::text, jsonb_build_object('gender', p_gender));
end $$;
grant execute on function public.set_my_gender(text) to authenticated;
