-- ============================================================
-- Allow 班主任 (class_teacher) and 科主任 (subject_head) to edit
-- student basic info (個人基本資料)
-- Timestamp: 2026-05-05 13:57:00
-- ============================================================

UPDATE public.role_permissions
SET permissions = jsonb_set(permissions, '{basic}', '[1,1]'::jsonb, true),
    updated_date = now()
WHERE role IN ('class_teacher', 'subject_head');
