-- 23_reply_spoof_fix.sql — a member could post a reply flagged as staff.
-- Verified: a member inserted a reply with is_admin = true and it rendered as "MY GYM team".
-- The member insert policy now requires is_admin = false; staff replies need the admin policy.

drop policy if exists replies_insert on public.support_replies;

create policy replies_insert on public.support_replies
  for insert with check (
    public.second_factor_ok()
    and is_admin = false
    and exists (
      select 1 from public.support_tickets t
      where t.id = support_replies.ticket_id and t.owner_id = auth.uid()
    )
  );
