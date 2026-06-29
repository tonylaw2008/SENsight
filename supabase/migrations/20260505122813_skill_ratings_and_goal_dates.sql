-- ============================================================
-- student_skill_ratings table + start_date on student_goals
-- + drop skill_dimension from training_library
-- Timestamp: 20260505122813
-- ============================================================

-- 1. Create student_skill_ratings table
CREATE TABLE IF NOT EXISTS public.student_skill_ratings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id   uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  type         text NOT NULL,
  dimension    text NOT NULL,
  score        integer NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment      text,
  rated_by     text,
  rated_date   date NOT NULL DEFAULT current_date,
  created_date timestamptz NOT NULL DEFAULT now(),
  updated_date timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_skill_ratings_student ON public.student_skill_ratings(student_id);
CREATE INDEX IF NOT EXISTS idx_skill_ratings_type    ON public.student_skill_ratings(type);

ALTER TABLE public.student_skill_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "skill_ratings_select" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_select" ON public.student_skill_ratings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "skill_ratings_insert" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_insert" ON public.student_skill_ratings
  FOR INSERT TO authenticated
  WITH CHECK (public.can_edit_training_library(type) OR public.is_admin());

DROP POLICY IF EXISTS "skill_ratings_update" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_update" ON public.student_skill_ratings
  FOR UPDATE TO authenticated
  USING (public.can_edit_training_library(type) OR public.is_admin());

DROP POLICY IF EXISTS "skill_ratings_delete" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_delete" ON public.student_skill_ratings
  FOR DELETE TO authenticated
  USING (public.can_edit_training_library(type) OR public.is_admin());

DROP TRIGGER IF EXISTS skill_ratings_updated ON public.student_skill_ratings;
CREATE TRIGGER skill_ratings_updated
  BEFORE UPDATE ON public.student_skill_ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_date();

-- 2. Add start_date to student_goals
ALTER TABLE public.student_goals ADD COLUMN IF NOT EXISTS start_date date;

-- 3. Drop skill_dimension from training_library
ALTER TABLE public.training_library DROP COLUMN IF EXISTS skill_dimension;
