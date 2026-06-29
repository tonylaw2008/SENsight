-- ============================================================
-- Add game_therapy_goals column to students
-- Timestamp: 20260428105708
-- ============================================================

alter table public.students
add column if not exists game_therapy_goals text;
