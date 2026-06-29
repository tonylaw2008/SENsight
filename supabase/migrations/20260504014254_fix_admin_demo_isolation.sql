-- Fix the bug where real admins (is_admin() = true) saw demo sandboxed data.
-- Previously, when public.is_admin() then true.
-- Now, they only see demo_tenant_id is null (real school data).

-- 1. Helper function
create or replace function public.can_see_demo_row(p_demo_tenant_id uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select case
    when public.is_demo_admin() then p_demo_tenant_id = auth.uid()
    else                             p_demo_tenant_id is null
  end;
$$;

-- 2. USERS
drop policy if exists "users_select" on public.users;
create policy "users_select" on public.users
for select to authenticated using (
  case
    when public.is_demo_admin() then auth_user_id = auth.uid()
    else                             role != 'demo_admin'
  end
);

-- 3. THERAPY RECORDS
drop policy if exists "therapy_records_select" on public.therapy_records;
create policy "therapy_records_select" on public.therapy_records
for select to authenticated
using (
  case
    when public.is_demo_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = auth.uid()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      (public.has_permission(lower(record_type), 'view'))
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 4. ATTENDANCE RECORDS (academic_select)
drop policy if exists "academic_select" on public.attendance_records;
create policy "academic_select" on public.attendance_records
for select to authenticated
using (
  case
    when public.is_demo_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = auth.uid()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      public.has_permission('academic', 'view')
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 5. CONTACT LOGS
drop policy if exists "contact_logs_select" on public.contact_logs;
create policy "contact_logs_select" on public.contact_logs
for select to authenticated
using (
  case
    when public.is_demo_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = auth.uid()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      (public.has_permission('social', 'view') or public.has_permission('behavior', 'view'))
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 6. MILESTONES
drop policy if exists "milestones_select" on public.milestones;
create policy "milestones_select" on public.milestones
for select to authenticated
using (
  case
    when public.is_demo_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = auth.uid()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      public.has_permission('academic', 'view')
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 7. STUDENT GOALS
drop policy if exists "student_goals_select" on public.student_goals;
create policy "student_goals_select" on public.student_goals
for select to authenticated
using (
  case
    when public.is_demo_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = auth.uid()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 8. STUDENT GOAL SCORES
drop policy if exists "student_goal_scores_select" on public.student_goal_scores;
create policy "student_goal_scores_select" on public.student_goal_scores
for select to authenticated
using (
  case
    when public.is_demo_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = auth.uid()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);
