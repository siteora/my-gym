-- 19_meal_items_fix.sql — members could not add food to a meal.
-- Verified defect: inserting into meal_items returned 403 even at AAL2 because the
-- policy's WITH CHECK nested a subquery on meals inside the RLS check. Replaced with a
-- SECURITY DEFINER ownership helper, which is evaluated once, without nested RLS.

create or replace function public.owns_meal(p_meal uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select exists (
    select 1 from public.meals m
    where m.id = p_meal and m.owner_id = auth.uid()
  );
$function$;

revoke all on function public.owns_meal(uuid) from public, anon;
grant execute on function public.owns_meal(uuid) to authenticated;

drop policy if exists meal_items_all on public.meal_items;

create policy meal_items_select on public.meal_items
  for select using (
    (public.owns_meal(meal_id) and public.second_factor_ok())
    or (public.is_admin() and public.jwt_aal() = 'aal2')
  );

create policy meal_items_insert on public.meal_items
  for insert with check (
    public.second_factor_ok() and public.owns_meal(meal_id)
  );

create policy meal_items_update on public.meal_items
  for update using (public.second_factor_ok() and public.owns_meal(meal_id))
  with check (public.second_factor_ok() and public.owns_meal(meal_id));

create policy meal_items_delete on public.meal_items
  for delete using (public.second_factor_ok() and public.owns_meal(meal_id));
