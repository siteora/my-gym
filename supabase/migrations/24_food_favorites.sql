-- 24_food_favorites.sql — favourite foods, so the add-meal search can put them first.
-- Mirrors exercise_favorites: private to the owner, 2FA-gated writes.

create table if not exists public.food_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id uuid not null references public.foods (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, food_id)
);

alter table public.food_favorites enable row level security;

drop policy if exists food_favorites_select on public.food_favorites;
create policy food_favorites_select on public.food_favorites
  for select using (user_id = auth.uid() or (public.is_admin() and public.jwt_aal() = 'aal2'));

drop policy if exists food_favorites_insert on public.food_favorites;
create policy food_favorites_insert on public.food_favorites
  for insert with check (user_id = auth.uid() and public.second_factor_ok());

drop policy if exists food_favorites_delete on public.food_favorites;
create policy food_favorites_delete on public.food_favorites
  for delete using (user_id = auth.uid() and public.second_factor_ok());

create index if not exists food_favorites_user_idx on public.food_favorites (user_id);
