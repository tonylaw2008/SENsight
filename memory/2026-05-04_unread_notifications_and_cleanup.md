# Memory: Unread Notifications Optimization & Cleanup

Date: 2026-05-04

- **Optimization:** To prevent the AppLayout from fetching all notification history just to calculate the unread count red dot, a new PostgreSQL view `unread_notifications` was created. This view uses `security_invoker = true` to maintain tenant isolation RLS, and directly filters out notifications that the user has already read. The `AppLayout` now only fetches from this view.
- **Cleanup / Recycling:** A PostgreSQL trigger `trg_cleanup_old_notifications` was added to `notifications`. Every time a new notification is inserted, it automatically deletes any notifications older than 30 days. This keeps the database lean and ensures the "all notifications" payload in `Notifications.jsx` remains small and fast over time.
