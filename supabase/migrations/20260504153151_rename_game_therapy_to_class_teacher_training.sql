-- Rename type value '遊戲訓練' → '班主任訓練' across goal and library tables
-- Also update the RLS helper function to accept the new type string
-- Timestamp: 20260504153151

UPDATE public.training_library
SET type = '班主任訓練'
WHERE type = '遊戲訓練';

UPDATE public.student_goals
SET type = '班主任訓練'
WHERE type = '遊戲訓練';

UPDATE public.student_goal_scores
SET type = '班主任訓練'
WHERE type = '遊戲訓練';

-- Update the RLS helper to recognise the new type string
CREATE OR REPLACE FUNCTION public.can_edit_training_library(p_type text)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.auth_user_id = auth.uid()
      AND (
        u.role IN ('admin', 'principal', 'vice_principal', 'assistant_principal')
        OR (u.role = 'pt' AND p_type = 'PT')
        OR (u.role = 'ot' AND p_type = 'OT')
        OR (u.role = 'st' AND p_type = 'ST')
        OR (
          p_type = '班主任訓練'
          AND u.role IN ('class_teacher', 'subject_head')
        )
      )
  );
$$;
