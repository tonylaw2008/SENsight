-- Migration: Add toilet_independence field to students
-- Date: 2026-05-05 13:34:00
-- Purpose: Replace free-text toilet fields with structured independence level + notes

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS toilet_independence text DEFAULT '需要輔助',
  ADD COLUMN IF NOT EXISTS toilet_notes text;

-- Back-fill from existing diaper_mode where possible
UPDATE public.students
SET toilet_independence = CASE
  WHEN diaper_mode ILIKE '%自行%' THEN '自行如廁'
  ELSE '需要輔助'
END,
toilet_notes = CONCAT_WS(
  '；',
  NULLIF(TRIM(COALESCE(toilet_frequency, '')), ''),
  NULLIF(TRIM(COALESCE(diaper_mode, '')), ''),
  NULLIF(TRIM(COALESCE(toilet_expression, '')), '')
)
WHERE toilet_independence IS NULL OR toilet_notes IS NULL;
