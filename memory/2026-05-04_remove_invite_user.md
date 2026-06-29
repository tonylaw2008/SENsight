# Memory: Removed Invite User Feature

Date: 2026-05-04

- **Task:** Remove the "Invite User" functionality from the system.
- **Frontend Changes:**
    - Modified `src/pages/UserManagement.jsx` to remove the "邀請用戶" (Invite User) button, the invite dialog, and all related state/functions (`inviteForm`, `inviteUser`, etc.).
    - Cleaned up unused icons (`UserPlus`, `Mail`).
- **Backend Changes:**
    - Modified `server.js` to remove the `/api/invite-user` endpoint.
    - Preserved the health check and production static file serving logic.
