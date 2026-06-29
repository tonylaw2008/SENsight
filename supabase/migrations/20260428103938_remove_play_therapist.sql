-- ============================================================
-- Remove play_therapist role
-- Timestamp: 20260428103938
-- ============================================================

delete from public.role_permissions
where role = 'play_therapist';
