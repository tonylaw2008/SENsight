-- Case 51: milestones RLS should use learning edit (matches UI + role_permissions for PT/OT/ST)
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
      (
        public.has_permission('learning', 'edit')
        or public.has_permission('academic', 'edit')
        or public.is_admin()
      )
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
      (
        public.has_permission('learning', 'edit')
        or public.has_permission('academic', 'edit')
        or public.is_admin()
      )
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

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
    else
      (
        public.has_permission('learning', 'view')
        or public.has_permission('academic', 'view')
        or public.is_admin()
      )
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);
