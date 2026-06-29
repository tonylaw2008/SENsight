# Notifications Isolation Bug
Date: 2026-05-08

## Problem
Real school staff (Admin) were able to see notifications from demo tenants (like `Demo3` and `Demo2`) in the `notifications` page, violating tenant isolation. This same bug likely affected other core tables like `students` and `watch_groups`.

## Cause
On May 6th, migration `20260506071013_multi_tenant_demo_roles.sql` accidentally re-introduced a regression that had previously been fixed on May 4th. It updated the `public.can_see_demo_row` function and included `when public.is_admin() then true`.
Because the `notifications_select` RLS policy relies on `public.can_see_demo_row(demo_tenant_id)`, this caused real admins to bypass isolation and see ALL demo notifications.

## Solution
Created migration `20260508000001_fix_can_see_demo_row.sql` to explicitly overwrite `public.can_see_demo_row(p_demo_tenant_id uuid)` and remove the `when public.is_admin() then true` line. 
Real admins now default to the `else p_demo_tenant_id is null` branch, ensuring they only see real school notifications.