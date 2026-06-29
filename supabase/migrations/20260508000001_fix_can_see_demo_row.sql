-- ============================================================
-- Fix can_see_demo_row to properly isolate real admins
-- ============================================================
-- The previous migration 20260506071013_multi_tenant_demo_roles.sql
-- accidentally re-introduced `when public.is_admin() then true`,
-- causing real admins to see all demo data across tables like
-- notifications, students, and watch_groups.

create or replace function public.can_see_demo_row(p_demo_tenant_id uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select case
    when public.get_my_demo_tenant_id() is not null then p_demo_tenant_id = public.get_my_demo_tenant_id()
    else p_demo_tenant_id is null
  end;
$$;
