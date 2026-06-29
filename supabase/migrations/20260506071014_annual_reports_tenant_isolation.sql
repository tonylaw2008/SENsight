-- ============================================================
-- Annual Reports Tenant Isolation
-- ============================================================

DROP POLICY IF EXISTS "annual_reports_select" ON public.annual_reports;
CREATE POLICY "annual_reports_select" ON public.annual_reports
FOR SELECT TO authenticated
USING (
  CASE
    WHEN public.is_demo_user() THEN
      EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    WHEN public.is_admin() THEN true
    ELSE
      EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id IS NULL
      )
  END
);

DROP POLICY IF EXISTS "annual_reports_insert" ON public.annual_reports;
CREATE POLICY "annual_reports_insert" ON public.annual_reports
FOR INSERT TO authenticated
WITH CHECK (
  CASE
    WHEN public.is_demo_user() THEN
      EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    ELSE
      (public.has_permission('basic', 'edit') OR public.is_admin())
      AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id IS NULL
      )
  END
);

DROP POLICY IF EXISTS "annual_reports_update" ON public.annual_reports;
CREATE POLICY "annual_reports_update" ON public.annual_reports
FOR UPDATE TO authenticated
USING (
  CASE
    WHEN public.is_demo_user() THEN
      EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    ELSE
      (public.has_permission('basic', 'edit') OR public.is_admin())
      AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id IS NULL
      )
  END
);

DROP POLICY IF EXISTS "annual_reports_delete" ON public.annual_reports;
CREATE POLICY "annual_reports_delete" ON public.annual_reports
FOR DELETE TO authenticated
USING (
  CASE
    WHEN public.is_demo_user() THEN
      EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    ELSE
      public.is_admin()
      AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = student_id AND s.demo_tenant_id IS NULL
      )
  END
);