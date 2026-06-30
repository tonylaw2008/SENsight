-- Case 42: split 班主任訓練 into 遊戲治療 / 情緒治療 / 行為治療 / 學科

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS play_therapy_goals text,
  ADD COLUMN IF NOT EXISTS emotion_therapy_goals text,
  ADD COLUMN IF NOT EXISTS behavior_therapy_goals text,
  ADD COLUMN IF NOT EXISTS subject_goals text;

UPDATE public.students
SET play_therapy_goals = COALESCE(play_therapy_goals, game_therapy_goals)
WHERE game_therapy_goals IS NOT NULL AND game_therapy_goals <> '';

UPDATE public.training_library SET type = '遊戲治療' WHERE type IN ('班主任訓練', '遊戲訓練');
UPDATE public.student_goals SET type = '遊戲治療' WHERE type IN ('班主任訓練', '遊戲訓練');
UPDATE public.student_goal_scores SET type = '遊戲治療' WHERE type IN ('班主任訓練', '遊戲訓練');
UPDATE public.student_skill_ratings SET type = '遊戲治療' WHERE type IN ('班主任訓練', '遊戲訓練');

-- Copy game_therapy permissions to four new category keys
UPDATE public.role_permissions
SET permissions = (permissions - 'game_therapy')
  || jsonb_build_object(
    'play_therapy', COALESCE(permissions->'game_therapy', '[1,1]'::jsonb),
    'emotion_therapy', COALESCE(permissions->'game_therapy', '[1,0]'::jsonb),
    'behavior_therapy', COALESCE(permissions->'game_therapy', '[1,0]'::jsonb),
    'subjects', COALESCE(permissions->'academic', permissions->'game_therapy', '[1,0]'::jsonb)
  )
WHERE permissions ? 'game_therapy';

-- Roles that never had game_therapy: ensure keys exist
UPDATE public.role_permissions
SET permissions = permissions
  || jsonb_build_object(
    'play_therapy', COALESCE(permissions->'play_therapy', '[0,0]'::jsonb),
    'emotion_therapy', COALESCE(permissions->'emotion_therapy', '[0,0]'::jsonb),
    'behavior_therapy', COALESCE(permissions->'behavior_therapy', '[0,0]'::jsonb),
    'subjects', COALESCE(permissions->'subjects', COALESCE(permissions->'academic', '[0,0]'::jsonb))
  )
WHERE NOT (permissions ? 'play_therapy');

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
          p_type IN ('遊戲治療', '情緒治療', '行為治療', '學科')
          AND u.role IN ('class_teacher', 'subject_head', 'subject_teacher', 'social_worker')
        )
      )
  );
$$;
