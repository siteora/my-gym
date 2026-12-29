-- 22_support.sql — make the support desk usable by both sides.
-- Members could already open a ticket and reply; admins had no UPDATE policy on
-- support_tickets, so nobody could move a ticket to in_progress/resolved.

drop policy if exists support_tickets_admin_update on public.support_tickets;
create policy support_tickets_admin_update on public.support_tickets
  for update using (public.is_admin() and public.jwt_aal() = 'aal2')
  with check (public.is_admin() and public.jwt_aal() = 'aal2');

drop policy if exists replies_insert_admin on public.support_replies;
create policy replies_insert_admin on public.support_replies
  for insert with check (public.is_admin() and public.jwt_aal() = 'aal2' and is_admin = true);

-- A reply should always move the ticket forward and refresh its timestamp.
create or replace function public.support_ticket_touch()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.support_tickets
     set updated_at = now(),
         status = case when new.is_admin and status = 'open' then 'in_progress' else status end
   where id = new.ticket_id;
  return new;
end
$function$;

drop trigger if exists support_reply_touch on public.support_replies;
create trigger support_reply_touch
  after insert on public.support_replies
  for each row execute function public.support_ticket_touch();
