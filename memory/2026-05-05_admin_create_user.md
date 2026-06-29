# Admin Create User (Direct, No Invite)

**Date:** 2026-05-05

## What
Added server-side `POST /api/admin/create-user` endpoint and frontend UI to let admins create user accounts directly with email + password + role, without sending an invite email.

## How it works
- Server endpoint in `server.js` authenticates the caller via JWT, verifies admin role from `public.users`, then calls `supabase.auth.admin.createUser()` with `email_confirm: true`.
- The existing `on_auth_user_created` trigger auto-populates `public.users` with the role from `user_metadata`.
- Frontend in `UserManagement.jsx` has a "新增用戶" button (hidden for demo_admin) that opens a dialog with email, password, full name, and role fields.

## Files changed
- `server.js` — new `/api/admin/create-user` endpoint
- `src/pages/UserManagement.jsx` — create user button + dialog + API call
