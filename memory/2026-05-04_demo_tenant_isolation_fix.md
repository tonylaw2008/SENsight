# Memory: Demo Tenant Environment Isolation Bug

Date: 2026-05-04

- **Issue:** The master environment (real school data) was mixing up with the tenant environment (demo sandbox data). Real admins (`is_admin() = true`) were able to see all data, including demo tenants.
- **Cause:** In the RLS policies and `can_see_demo_row` function introduced in `20260420000000_add_demo_admin_role.sql`, there were branches like `when public.is_admin() then true` which bypassed the tenant isolation for admins.
- **Resolution:** Created a new migration (`20260504014254_fix_admin_demo_isolation.sql`) to update `can_see_demo_row` and other related select policies. Instead of `then true`, admins now use the same tenant check as other real staff (`demo_tenant_id is null`), ensuring they only see real school data and demo environments remain isolated.
