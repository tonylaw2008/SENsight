# Session Log — 2026-04-20
**Topic:** Demo Admin Role, Tenant Isolation, Scripts, Bug Fixes

---

## 1. DB Backup

- Created `backups/20260420_pre_demo_admin/` with:
  - `schema_snapshot.sql` — copy of `20260415000000_initial_schema.sql`
  - `seed_snapshot.sql` — copy of `supabase/seed.sql`
  - `README.md` — instructions for live DB dump via Dashboard / CLI / pg_dump

---

## 2. Migrations Applied (in order)

| File | Purpose |
|---|---|
| `20260420000000_add_demo_admin_role.sql` | Core demo isolation — adds `demo_tenant_id` to `students` + `watch_groups`, new helper functions `is_demo_admin()` + `can_see_demo_row()`, trigger `set_demo_tenant_id`, updated RLS on all tables, seeds `demo_admin` permissions |
| `20260420000001_watch_groups_private.sql` | Made watch groups private per user — each user only sees their own watch groups (admins see all) |
| `20260420000002_fix_protect_role_service_key.sql` | Fixed `protect_user_role` trigger to allow service role (`auth.uid() IS NULL`) to change user roles — needed by `create-demo-user.js` script |
| `20260420000003_notifications_demo_isolation.sql` | Added `demo_tenant_id` to `notifications`, updated RLS, updated `notify_new_student_goal` trigger to propagate `demo_tenant_id` from student |
| `20260420000004_fix_demo_tenant_trigger.sql` | Fixed `set_demo_tenant_id` trigger to respect explicitly-set values — previously overwrote caller's `demo_tenant_id` with NULL when service role had `auth.uid() = NULL` |

> **⚠️ Migrations 20260420000003 and 20260420000004 still need to be applied to the remote DB via Supabase Dashboard SQL Editor as of end of session.**

---

## 3. New Scripts

### `scripts/create-demo-user.js`
Creates a `demo_admin` auth user + public.users profile, then optionally seeds data.

```bash
# Basic usage
node scripts/create-demo-user.js --email demo@client.com --tenant-name "School A"

# With custom password, skip seed
node scripts/create-demo-user.js --email demo@client.com --password "Pass123!" --no-seed

# Re-seed existing user
node scripts/create-demo-user.js --email demo@client.com --seed --clear
```

### `scripts/seed-demo-tenant.js`
Seeds realistic sample data for a demo tenant (4 students, 6 therapy records, 20 attendance records, 5 milestones, 3 contact logs, 1 watch group, 1 welcome notification).

```bash
node scripts/seed-demo-tenant.js --tenant-id <auth-uid> --tenant-name "School A" [--clear]
```

**Known fix in seed script:**
- Added `BOOL_DEFAULTS` spread to all student objects — supabase-js batch INSERT sends explicit `null` for missing keys across array rows, violating `NOT NULL` constraints on boolean columns.
- `clearTenant()` now also deletes orphaned records by `student_code LIKE 'DEMO-XXXX-%'` to handle rows where trigger overwrote `demo_tenant_id` to NULL.

---

## 4. Frontend Changes

### `src/lib/constants.js`
- Added `{ value: 'demo_admin', label: '示範帳號 (Demo)' }` to `ROLES`
- Added `export const DEMO_ROLES = ['demo_admin']`

### `src/lib/demoUser.js`
- Added `setUserEmail` action to zustand store
- Previously hardcoded `userEmail: 'demo@school.hk'` was never updated after login — caused wrong `owner_email` on watch group creation

### `src/components/layout/AppLayout.jsx`
- Syncs `authUser.email` and `authUser.full_name` into `useDemoUser` store on login (fixes `owner_email` bug)
- Shows amber demo banner for `demo_admin`: *"示範模式 — 您的資料完全獨立，不會與其他用戶共享"*
- Role switcher dropdown now available to both `isRealAdmin` and `isDemoAdmin`
- `demo_admin` excluded from role switcher list (no point switching TO demo_admin)
- **Nav filter bug fix:** changed `|| isDemoAdmin` → `|| currentRole === 'demo_admin'` so switching role actually changes the nav

### `src/pages/UserManagement.jsx`
- `isDemoAdmin` removed as standalone override for `canAdmin`
- New logic: `canAdmin = isRealAdmin || ADMIN_ROLES.includes(currentRole) || (isDemoAdmin && currentRole === 'demo_admin')`
- Switching to non-admin role now correctly shows access denied
- Invite / Edit / Delete buttons hidden for `isDemoAdmin`
- Amber notice banner shown for demo users

### `src/pages/AdminPermissions.jsx`
- `canAdmin` always blocked for `isDemoAdmin` regardless of switched role (intentional — demo users should never modify global school permissions)
- Amber notice banner shown for demo users

### `package.json`
- Added `"demo:create-user"` and `"demo:seed-tenant"` npm script shortcuts

---

## 5. Demo Users Created

| Email | Tenant ID | Tenant Name | Password |
|---|---|---|---|
| demo@client.com | aeed8a03-5ceb-4649-8a3f-ae7c7444b4a0 | Client A Demo | V9UcSdhDmRjy |
| demo2@client.com | da1e55ee-a9ec-4032-af50-e395f2def76a | Client A Demo 2 | !Tapp4J@#Sgc |

> ⚠️ demo2's seed data has `demo_tenant_id = NULL` (migration 20260420000004 not applied yet). Re-seed after applying migrations.

---

## 6. Key Design Decisions

### Demo isolation model
- `demo_tenant_id uuid` added to: `students`, `watch_groups`, `notifications`
- Child tables (`therapy_records`, `attendance_records`, `contact_logs`, `milestones`, `student_goals`, `student_goal_scores`, `watch_group_students`) derive isolation via JOIN to parent `students.demo_tenant_id`
- `NULL` = real school data; `auth.uid()` = demo sandbox
- Real staff: see only `demo_tenant_id IS NULL` rows
- Real admins: see everything
- `demo_admin`: see only `demo_tenant_id = auth.uid()` rows

### Watch groups
- Changed from shared (all staff see all) → private (each user sees only their own)
- Admins still see all real watch groups

### Role switcher for demo_admin
- Lets demo users simulate any role to show clients different perspectives
- Data stays isolated at DB level regardless of switched role
- `isDemoAdmin` = data isolation concern (always based on `realRole`)
- `currentRole` = UI concern (changes when switched)
- These two must NOT be conflated in permission checks

---

## 7. Bugs Fixed During Session

| Bug | Cause | Fix |
|---|---|---|
| `create-demo-user.js` role update blocked | `protect_user_role` trigger rejected service role (auth.uid()=NULL) | Migration 20260420000002 |
| Seed `NOT NULL` violation on `chair_safety_belt` | supabase-js fills missing keys with null in batch INSERT | Added `BOOL_DEFAULTS` spread |
| Real school notifications visible to demo users | No `demo_tenant_id` on notifications table | Migration 20260420000003 |
| Seed students had `demo_tenant_id = NULL` | Trigger overwrote explicit value when auth.uid()=NULL | Migration 20260420000004 |
| `--clear` couldn't find orphaned students | They had `demo_tenant_id = NULL` from broken seed runs | Added `LIKE 'DEMO-XXXX-%'` fallback delete |
| Role switcher did nothing visually | Nav/pages used `isDemoAdmin` (always true) instead of `currentRole` | Changed nav filter and UserManagement canAdmin |
| Watch group `owner_email` always `'demo@school.hk'` | `useDemoUser` email was never synced from auth | Added `setUserEmail` + AppLayout sync |
