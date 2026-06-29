# Memory: Sandbox Tenant Isolation Limitation

Date: 2026-05-06

## Issue
When creating demo sandbox users with roles other than `demo_admin` (e.g., `pt`, `ot`), they are not correctly placed into the demo tenant and instead act like real school staff, seeing real data or nothing.

## Root Cause
The current tenant isolation design (implemented in `20260420000000_add_demo_admin_role.sql` and subsequent migrations) strictly binds tenant data to the creator's `auth.uid()`.
1. The `set_demo_tenant_id()` trigger only applies tenant IDs if the user role is exactly `'demo_admin'`.
2. Dozens of RLS policies explicitly check `demo_tenant_id = auth.uid()` to determine access.
3. Because non-admins (like `demo3.pt`) have a different `auth.uid()` and are not `demo_admin`, they bypass the demo sandbox logic and are treated as real school staff (`demo_tenant_id IS NULL`).

## Recommended Solution
To support multiple roles (e.g., PTs, Teachers) inside a single demo sandbox:
1. Add a `demo_tenant_id uuid` column to the `public.users` table.
2. Link sub-users (like `demo3.pt`) to the primary demo admin's `auth_user_id` by setting their `demo_tenant_id`.
3. Update `set_demo_tenant_id()` to pull the tenant ID from the `users` table instead of hardcoding `auth.uid()`.
4. Update all RLS policies across the ~29 tables to use a new `public.get_my_demo_tenant_id()` function instead of `auth.uid()`.