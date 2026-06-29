-- ============================================================
-- Create annual_reports table
-- Timestamp: 20260505113019
-- ============================================================

-- 1. Create annual_reports table
CREATE TABLE IF NOT EXISTS public.annual_reports (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  year             integer NOT NULL,
  status           text NOT NULL DEFAULT '草稿',
  pt_summary       text,
  ot_summary       text,
  st_summary       text,
  class_teacher_summary text,
  overall_progress text,
  recommendations  text,
  goal_annotations jsonb DEFAULT '{}'::jsonb,
  created_by       text,
  created_date     timestamptz NOT NULL DEFAULT now(),
  updated_date     timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id, year)
);

CREATE INDEX IF NOT EXISTS idx_annual_reports_student ON public.annual_reports(student_id);

-- RLS for annual_reports
ALTER TABLE public.annual_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "annual_reports_select" ON public.annual_reports;
CREATE POLICY "annual_reports_select" ON public.annual_reports
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "annual_reports_insert" ON public.annual_reports;
CREATE POLICY "annual_reports_insert" ON public.annual_reports
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('basic', 'edit') OR public.is_admin());

DROP POLICY IF EXISTS "annual_reports_update" ON public.annual_reports;
CREATE POLICY "annual_reports_update" ON public.annual_reports
  FOR UPDATE TO authenticated
  USING (public.has_permission('basic', 'edit') OR public.is_admin());

DROP POLICY IF EXISTS "annual_reports_delete" ON public.annual_reports;
CREATE POLICY "annual_reports_delete" ON public.annual_reports
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- Auto-update trigger
DROP TRIGGER IF EXISTS annual_reports_updated ON public.annual_reports;
CREATE TRIGGER annual_reports_updated
  BEFORE UPDATE ON public.annual_reports
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_date();
