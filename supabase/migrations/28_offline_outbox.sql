-- 28: idempotent logging from the offline queue.
-- Every logged row carries a client-generated id, so a retry after a dropped
-- connection can never duplicate a meal, a glass of water or a set.
alter table public.meals          add column if not exists client_id uuid;
alter table public.water_logs     add column if not exists client_id uuid;
alter table public.meal_items     add column if not exists client_id uuid;
alter table public.workout_sets   add column if not exists client_id uuid;

create unique index if not exists meals_client_id_key       on public.meals (client_id);
create unique index if not exists water_logs_client_id_key   on public.water_logs (client_id);
create unique index if not exists meal_items_client_id_key   on public.meal_items (client_id);
create unique index if not exists workout_sets_client_id_key on public.workout_sets (client_id);
