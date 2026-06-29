-- ============================================================
-- Student skill ratings: tenant isolation + demo_admin support
-- Timestamp: 20260505132000
-- ============================================================

-- Problem:
-- - Existing policies only used can_edit_training_library(type) / is_admin().
-- - demo_admin was blocked on INSERT (RLS 42501).
-- - SELECT was not tenant-isolated by student ownership.

-- Strategy:
-- - Derive tenant visibility from linked students.demo_tenant_id.
-- - demo_admin can access only rows for students in their own demo tenant.
-- - real staff can access only real-school students (demo_tenant_id IS NULL).

DROP POLICY IF EXISTS "skill_ratings_select" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_select" ON public.student_skill_ratings
  FOR SELECT TO authenticated
  USING (
    CASE
      WHEN public.is_demo_admin() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = auth.uid()
        )
      ELSE
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id IS NULL
        )
    END
  );

DROP POLICY IF EXISTS "skill_ratings_insert" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_insert" ON public.student_skill_ratings
  FOR INSERT TO authenticated
  WITH CHECK (
    CASE
      WHEN public.is_demo_admin() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = auth.uid()
        )
      ELSE
        (public.can_edit_training_library(type) OR public.is_admin())
        AND EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id IS NULL
        )
    END
  );

DROP POLICY IF EXISTS "skill_ratings_update" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_update" ON public.student_skill_ratings
  FOR UPDATE TO authenticated
  USING (
    CASE
      WHEN public.is_demo_admin() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = auth.uid()
        )
      ELSE
        (public.can_edit_training_library(type) OR public.is_admin())
        AND EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id IS NULL
        )
    END
  )
  WITH CHECK (
    CASE
      WHEN public.is_demo_admin() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = auth.uid()
        )
      ELSE
        (public.can_edit_training_library(type) OR public.is_admin())
        AND EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id IS NULL
        )
    END
  );

DROP POLICY IF EXISTS "skill_ratings_delete" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_delete" ON public.student_skill_ratings
  FOR DELETE TO authenticated
  USING (
    CASE
      WHEN public.is_demo_admin() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = auth.uid()
        )
      ELSE
        (public.can_edit_training_library(type) OR public.is_admin())
        AND EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id IS NULL
        )
    END
  );
