-- ============================================================
-- Add can_use_ai column to users table
-- Timestamp: 20260511000000
-- ============================================================

alter table public.users add column if not exists can_use_ai boolean not null default true;
