-- 1. Create view for unread notifications with security invoker
-- This ensures RLS policies on public.notifications are respected
create or replace view public.unread_notifications
with (security_invoker = true)
as
select n.*
from public.notifications n
where not exists (
  select 1 from public.notification_reads nr
  join public.users u on nr.user_id = u.id
  where nr.notification_id = n.id
  and u.auth_user_id = auth.uid()
);

grant select on public.unread_notifications to authenticated;

-- 2. Use pg_cron for cleanup instead of an insert trigger to avoid performance overhead
-- First, drop the old trigger and function if they were accidentally deployed
drop trigger if exists trg_cleanup_old_notifications on public.notifications;
drop function if exists public.cleanup_old_notifications();

-- Requires pg_cron extension
create extension if not exists pg_cron;

-- Schedule the cleanup to run every day at 3:00 AM
select cron.schedule(
  'cleanup_old_notifications',
  '0 3 * * *',
  $$ delete from public.notifications where created_date < now() - interval '30 days'; $$
);

-- Perform an initial cleanup now
delete from public.notifications where created_date < now() - interval '30 days';