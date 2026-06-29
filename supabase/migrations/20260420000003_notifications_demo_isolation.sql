-- ============================================================
-- Add demo isolation to notifications
-- Timestamp: 20260420000003
--
-- Problem: demo_admin users could see all real school
-- notifications because the notifications table had no
-- demo_tenant_id column.
--
-- Fix:
--   1. Add demo_tenant_id to notifications.
--   2. Update RLS so demo_admin sees only their own
--      demo notifications; real staff see only real ones.
--   3. Update notify_new_student_goal trigger to propagate
--      demo_tenant_id from the student being notified about.
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- 1. Schema
-- ─────────────────────────────────────────────────────────────

alter table public.notifications
  add column if not exists demo_tenant_id uuid;

create index if not exists idx_notifications_demo_tenant
  on public.notifications(demo_tenant_id);


-- ─────────────────────────────────────────────────────────────
-- 2. RLS
-- ─────────────────────────────────────────────────────────────

drop policy if exists "auth_notifications" on public.notifications;

create policy "notifications_select" on public.notifications
for select to authenticated
using (public.can_see_demo_row(demo_tenant_id));

-- Anyone authenticated can insert notifications (triggers need this);
-- demo_tenant_id is set by the trigger or explicitly by scripts.
drop policy if exists "notifications_insert" on public.notifications;

create policy "notifications_insert" on public.notifications
for insert to authenticated
with check (true);

-- Only admins (or service role via no auth.uid()) can delete/update
drop policy if exists "notifications_update" on public.notifications;
drop policy if exists "notifications_delete" on public.notifications;

create policy "notifications_update" on public.notifications
for update to authenticated
using (public.is_admin() or public.is_demo_admin());

create policy "notifications_delete" on public.notifications
for delete to authenticated
using (public.is_admin() or public.is_demo_admin());


-- ─────────────────────────────────────────────────────────────
-- 3. Update trigger: propagate demo_tenant_id from student
-- ─────────────────────────────────────────────────────────────

create or replace function public.notify_new_student_goal()
returns trigger language plpgsql security definer as $$
declare
  student_name     text;
  student_class    text;
  v_demo_tenant_id uuid;
begin
  if (TG_OP = 'INSERT') then
    select name_zh, class_name, demo_tenant_id
      into student_name, student_class, v_demo_tenant_id
    from public.students
    where id = NEW.student_id;

    insert into public.notifications
      (title, message, type, target_roles, student_id, demo_tenant_id)
    values (
      '新訓練目標：' || student_name,
      coalesce(NEW.assigned_by, '治療師')
        || ' 已為 ' || student_name
        || '（' || student_class || '班）設定新的 '
        || NEW.type || ' 訓練目標：「' || NEW.title || '」。',
      'info',
      ARRAY['class_teacher', 'assistant_principal'],
      NEW.student_id,
      v_demo_tenant_id   -- null for real students, auth.uid() for demo students
    );
  end if;
  return NEW;
end;
$$;
