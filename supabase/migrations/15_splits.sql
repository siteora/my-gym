-- Workout splits & training programs: shared templates, member copies, admin management.
create table if not exists public.split_templates (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_en text not null,
  name_ar text not null,
  summary_ar text,
  summary_en text,
  days jsonb not null default '[]'::jsonb,
  focus text[] not null default '{}',
  owner_id uuid references public.profiles(id) on delete cascade,
  is_shared boolean not null default false,
  enabled boolean not null default true,
  forked_from uuid references public.split_templates(id) on delete set null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.split_template_exercises (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.split_templates(id) on delete cascade,
  day int not null,
  position int not null default 0,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '8-12'
);
create index if not exists split_tmpl_ex_tmpl_idx on public.split_template_exercises(template_id, day, position);

drop trigger if exists split_templates_updated on public.split_templates;
create trigger split_templates_updated before update on public.split_templates
  for each row execute function public.set_updated_at();

alter table public.split_templates enable row level security;
alter table public.split_template_exercises enable row level security;

drop policy if exists split_templates_select on public.split_templates;
create policy split_templates_select on public.split_templates for select
  using (is_shared or owner_id = auth.uid() or public.is_admin());

drop policy if exists split_templates_insert on public.split_templates;
create policy split_templates_insert on public.split_templates for insert
  with check ((is_shared and public.is_admin()) or (not is_shared and owner_id = auth.uid()));

-- A member can only ever edit their own copy; the shared template stays admin-only.
drop policy if exists split_templates_update on public.split_templates;
create policy split_templates_update on public.split_templates for update
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists split_templates_delete on public.split_templates;
create policy split_templates_delete on public.split_templates for delete
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists split_tmpl_ex_all on public.split_template_exercises;
create policy split_tmpl_ex_all on public.split_template_exercises for all
  using (exists (select 1 from public.split_templates t where t.id = template_id and (t.owner_id = auth.uid() or t.is_shared or public.is_admin())))
  with check (exists (select 1 from public.split_templates t where t.id = template_id and (t.owner_id = auth.uid() or public.is_admin())));
