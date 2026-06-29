-- ============================================================
-- Make watch groups private per user
-- Timestamp: 20260420000001
--
-- Before: all authenticated staff could SEE all watch groups
--         (only the owner could edit/delete).
-- After:  each user sees ONLY their own watch groups.
--         Admins see all real watch groups.
--         demo_admin see only their own demo groups (unchanged).
-- ============================================================

drop policy if exists "watch_groups_select" on public.watch_groups;

create policy "watch_groups_select" on public.watch_groups
for select to authenticated
using (
  case
    when public.is_demo_admin() then demo_tenant_id = auth.uid()
    when public.is_admin()      then true
    else owner_email = auth.jwt()->>'email' and demo_tenant_id is null
  end
);
