-- ============================================================
-- Support multiple roles per demo tenant
-- ============================================================

alter table public.users add column if not exists demo_tenant_id uuid;

-- Auto-migrate existing demo admins so they don't lose access
update public.users
set demo_tenant_id = auth_user_id
where role = 'demo_admin' and demo_tenant_id is null;

create or replace function public.get_my_demo_tenant_id()
returns uuid
language sql security definer
set search_path = public
as $$
  select demo_tenant_id from public.users where auth_user_id = auth.uid();
$$;

create or replace function public.is_demo_user()
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where auth_user_id = auth.uid()
      and demo_tenant_id is not null
  );
$$;

create or replace function public.can_see_demo_row(p_demo_tenant_id uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select case
    when public.get_my_demo_tenant_id() is not null then p_demo_tenant_id = public.get_my_demo_tenant_id()
    when public.is_admin() then true
    else p_demo_tenant_id is null
  end;
$$;

create or replace function public.set_demo_tenant_id()
returns trigger language plpgsql security definer as $$
declare
  v_demo_tenant_id uuid;
begin
  if new.demo_tenant_id is not null then
    return new;
  end if;

  select demo_tenant_id into v_demo_tenant_id
  from public.users
  where auth_user_id = auth.uid();

  if v_demo_tenant_id is not null then
    new.demo_tenant_id := v_demo_tenant_id;
  else
    new.demo_tenant_id := null;
  end if;

  return new;
end;
$$;

-- 5. RLS: STUDENTS
-- ─────────────────────────────────────────────────────────────

drop policy if exists "students_select" on public.students;
drop policy if exists "students_insert" on public.students;
drop policy if exists "students_update" on public.students;
drop policy if exists "students_delete" on public.students;

drop policy if exists "students_select" on public.students;
create policy "students_select" on public.students
for select to authenticated
using (public.can_see_demo_row(demo_tenant_id));

drop policy if exists "students_insert" on public.students;
create policy "students_insert" on public.students
for insert to authenticated
with check (
  case
    when public.is_demo_user() then demo_tenant_id = public.get_my_demo_tenant_id()
    else (public.has_permission('basic', 'edit') or public.is_admin())
         and demo_tenant_id is null
  end
);

drop policy if exists "students_update" on public.students;
create policy "students_update" on public.students
for update to authenticated
using (
  case
    when public.is_demo_user() then demo_tenant_id = public.get_my_demo_tenant_id()
    else (public.has_permission('basic', 'edit')
          or public.has_permission('medical', 'edit')
          or public.is_admin())
         and demo_tenant_id is null
  end
);

drop policy if exists "students_delete" on public.students;
create policy "students_delete" on public.students
for delete to authenticated
using (
  case
    when public.is_demo_user() then demo_tenant_id = public.get_my_demo_tenant_id()
    else public.is_admin() and demo_tenant_id is null
  end
);


-- ─────────────────────────────────────────────────────────────
-- 6. RLS: THERAPY RECORDS (isolation derived from students)
-- ─────────────────────────────────────────────────────────────

drop policy if exists "therapy_records_select" on public.therapy_records;
drop policy if exists "therapy_records_insert" on public.therapy_records;
drop policy if exists "therapy_records_update" on public.therapy_records;
drop policy if exists "therapy_records_delete" on public.therapy_records;

drop policy if exists "therapy_records_select" on public.therapy_records;
create policy "therapy_records_select" on public.therapy_records
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then true
    else
      (public.has_permission(lower(record_type), 'view'))
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "therapy_records_insert" on public.therapy_records;
create policy "therapy_records_insert" on public.therapy_records
for insert to authenticated
with check (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission(lower(record_type), 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "therapy_records_update" on public.therapy_records;
create policy "therapy_records_update" on public.therapy_records
for update to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission(lower(record_type), 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "therapy_records_delete" on public.therapy_records;
create policy "therapy_records_delete" on public.therapy_records
for delete to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else public.is_admin()
  end
);


-- ─────────────────────────────────────────────────────────────
-- 7. RLS: ATTENDANCE RECORDS (isolation derived from students)
-- ─────────────────────────────────────────────────────────────

drop policy if exists "academic_select"  on public.attendance_records;
drop policy if exists "academic_insert"  on public.attendance_records;
drop policy if exists "academic_update"  on public.attendance_records;
drop policy if exists "academic_delete"  on public.attendance_records;

drop policy if exists "academic_select" on public.attendance_records;
create policy "academic_select" on public.attendance_records
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then true
    else
      public.has_permission('academic', 'view')
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "academic_insert" on public.attendance_records;
create policy "academic_insert" on public.attendance_records
for insert to authenticated
with check (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission('academic', 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "academic_update" on public.attendance_records;
create policy "academic_update" on public.attendance_records
for update to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission('academic', 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "academic_delete" on public.attendance_records;
create policy "academic_delete" on public.attendance_records
for delete to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else public.is_admin()
  end
);


-- ─────────────────────────────────────────────────────────────
-- 8. RLS: CONTACT LOGS (isolation derived from students)
-- ─────────────────────────────────────────────────────────────

drop policy if exists "contact_logs_select" on public.contact_logs;
drop policy if exists "contact_logs_insert" on public.contact_logs;
drop policy if exists "contact_logs_update" on public.contact_logs;
drop policy if exists "contact_logs_delete" on public.contact_logs;

drop policy if exists "contact_logs_select" on public.contact_logs;
create policy "contact_logs_select" on public.contact_logs
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then true
    else
      (public.has_permission('social', 'view') or public.has_permission('behavior', 'view'))
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "contact_logs_insert" on public.contact_logs;
create policy "contact_logs_insert" on public.contact_logs
for insert to authenticated
with check (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission('social', 'edit') or public.has_permission('behavior', 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "contact_logs_update" on public.contact_logs;
create policy "contact_logs_update" on public.contact_logs
for update to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission('social', 'edit') or public.has_permission('behavior', 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "contact_logs_delete" on public.contact_logs;
create policy "contact_logs_delete" on public.contact_logs
for delete to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else public.is_admin()
  end
);


-- ─────────────────────────────────────────────────────────────
-- 9. RLS: MILESTONES (isolation derived from students)
-- ─────────────────────────────────────────────────────────────

drop policy if exists "milestones_select" on public.milestones;
drop policy if exists "milestones_insert" on public.milestones;
drop policy if exists "milestones_update" on public.milestones;
drop policy if exists "milestones_delete" on public.milestones;

drop policy if exists "milestones_select" on public.milestones;
create policy "milestones_select" on public.milestones
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then true
    else
      public.has_permission('academic', 'view')
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "milestones_insert" on public.milestones;
create policy "milestones_insert" on public.milestones
for insert to authenticated
with check (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission('academic', 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "milestones_update" on public.milestones;
create policy "milestones_update" on public.milestones
for update to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      (public.has_permission('academic', 'edit') or public.is_admin())
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "milestones_delete" on public.milestones;
create policy "milestones_delete" on public.milestones
for delete to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else public.is_admin()
  end
);


-- ─────────────────────────────────────────────────────────────
-- 10. RLS: STUDENT GOALS (isolation derived from students)
-- ─────────────────────────────────────────────────────────────

drop policy if exists "student_goals_select" on public.student_goals;
drop policy if exists "student_goals_insert" on public.student_goals;
drop policy if exists "student_goals_update" on public.student_goals;
drop policy if exists "student_goals_delete" on public.student_goals;

drop policy if exists "student_goals_select" on public.student_goals;
create policy "student_goals_select" on public.student_goals
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then true
    else
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "student_goals_insert" on public.student_goals;
create policy "student_goals_insert" on public.student_goals
for insert to authenticated
with check (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      public.can_edit_training_library(type)
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "student_goals_update" on public.student_goals;
create policy "student_goals_update" on public.student_goals
for update to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      public.can_edit_training_library(type)
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "student_goals_delete" on public.student_goals;
create policy "student_goals_delete" on public.student_goals
for delete to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      public.can_edit_training_library(type)
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);


-- ─────────────────────────────────────────────────────────────
-- 11. RLS: STUDENT GOAL SCORES (isolation derived from students)
-- ─────────────────────────────────────────────────────────────

drop policy if exists "student_goal_scores_select" on public.student_goal_scores;
drop policy if exists "student_goal_scores_insert" on public.student_goal_scores;
drop policy if exists "student_goal_scores_update" on public.student_goal_scores;
drop policy if exists "student_goal_scores_delete" on public.student_goal_scores;

drop policy if exists "student_goal_scores_select" on public.student_goal_scores;
create policy "student_goal_scores_select" on public.student_goal_scores
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then true
    else
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "student_goal_scores_insert" on public.student_goal_scores;
create policy "student_goal_scores_insert" on public.student_goal_scores
for insert to authenticated
with check (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      public.can_edit_training_library(type)
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "student_goal_scores_update" on public.student_goal_scores;
create policy "student_goal_scores_update" on public.student_goal_scores
for update to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      public.can_edit_training_library(type)
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

drop policy if exists "student_goal_scores_delete" on public.student_goal_scores;
create policy "student_goal_scores_delete" on public.student_goal_scores
for delete to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    else
      public.can_edit_training_library(type)
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);


-- ─────────────────────────────────────────────────────────────
-- 12. RLS: WATCH GROUPS (demo_tenant_id on the group itself)
-- ─────────────────────────────────────────────────────────────

drop policy if exists "watch_groups_select" on public.watch_groups;
drop policy if exists "watch_groups_insert" on public.watch_groups;
drop policy if exists "watch_groups_update" on public.watch_groups;
drop policy if exists "watch_groups_delete" on public.watch_groups;

drop policy if exists "watch_groups_select" on public.watch_groups;
create policy "watch_groups_select" on public.watch_groups
for select to authenticated
using (public.can_see_demo_row(demo_tenant_id));

drop policy if exists "watch_groups_insert" on public.watch_groups;
create policy "watch_groups_insert" on public.watch_groups
for insert to authenticated
with check (
  case
    when public.is_demo_user() then demo_tenant_id = public.get_my_demo_tenant_id()
    else
      (owner_email = auth.jwt()->>'email' or public.is_admin())
      and demo_tenant_id is null
  end
);

drop policy if exists "watch_groups_update" on public.watch_groups;
create policy "watch_groups_update" on public.watch_groups
for update to authenticated
using (
  case
    when public.is_demo_user() then demo_tenant_id = public.get_my_demo_tenant_id()
    else (owner_email = auth.jwt()->>'email' or public.is_admin()) and demo_tenant_id is null
  end
);

drop policy if exists "watch_groups_delete" on public.watch_groups;
create policy "watch_groups_delete" on public.watch_groups
for delete to authenticated
using (
  case
    when public.is_demo_user() then demo_tenant_id = public.get_my_demo_tenant_id()
    else (owner_email = auth.jwt()->>'email' or public.is_admin()) and demo_tenant_id is null
  end
);


-- ─────────────────────────────────────────────────────────────
-- 13. RLS: WATCH GROUP STUDENTS (derived from watch_groups)
-- ─────────────────────────────────────────────────────────────

-- Watch group students inherit visibility from their parent watch group.
-- The existing auth_watch_group_students policy is replaced.

drop policy if exists "auth_watch_group_students" on public.watch_group_students;

drop policy if exists "watch_group_students_select" on public.watch_group_students;
create policy "watch_group_students_select" on public.watch_group_students
for select to authenticated
using (
  exists (
    select 1 from public.watch_groups wg
    where wg.id = group_id
    and public.can_see_demo_row(wg.demo_tenant_id)
  )
);

drop policy if exists "watch_group_students_insert" on public.watch_group_students;
create policy "watch_group_students_insert" on public.watch_group_students
for insert to authenticated
with check (
  exists (
    select 1 from public.watch_groups wg
    where wg.id = group_id
    and public.can_see_demo_row(wg.demo_tenant_id)
  )
);

drop policy if exists "watch_group_students_update" on public.watch_group_students;
create policy "watch_group_students_update" on public.watch_group_students
for update to authenticated
using (
  exists (
    select 1 from public.watch_groups wg
    where wg.id = group_id
    and public.can_see_demo_row(wg.demo_tenant_id)
  )
);

drop policy if exists "watch_group_students_delete" on public.watch_group_students;
create policy "watch_group_students_delete" on public.watch_group_students
for delete to authenticated
using (
  exists (
    select 1 from public.watch_groups wg
    where wg.id = group_id
    and public.can_see_demo_row(wg.demo_tenant_id)
  )
);


-- ─────────────────────────────────────────────────────────────
-- 14. SEED: demo_admin permissions (same as admin, full access)
-- ─────────────────────────────────────────────────────────────

insert into public.role_permissions (role, permissions)
values (
  'demo_admin',
  '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'
)
on conflict (role) do update
  set permissions = excluded.permissions;
