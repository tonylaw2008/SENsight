-- ============================================================
-- Fix Tenant Isolation for all remaining tables
-- ============================================================

-- From supabase/migrations/20260420000003_notifications_demo_isolation.sql
DROP POLICY IF EXISTS "notifications_select" ON public.notifications;
create policy "notifications_select" on public.notifications
for select to authenticated
using (public.can_see_demo_row(demo_tenant_id));

-- Anyone authenticated can insert notifications (triggers need this);
-- demo_tenant_id is set by the trigger or explicitly by scripts.

DROP POLICY IF EXISTS "notifications_insert" ON public.notifications;
create policy "notifications_insert" on public.notifications
for insert to authenticated
with check (true);

-- Only admins (or service role via no auth.uid()) can delete/update

DROP POLICY IF EXISTS "notifications_update" ON public.notifications;
create policy "notifications_update" on public.notifications
for update to authenticated
using (public.is_admin() or public.is_demo_user());


DROP POLICY IF EXISTS "notifications_delete" ON public.notifications;
create policy "notifications_delete" on public.notifications
for delete to authenticated
using (public.is_admin() or public.is_demo_user());


-- ─────────────────────────────────────────────────────────────
-- 3. Update trigger: propagate demo_tenant_id from student
-- ─────────────────────────────────────────────────────────────



-- From supabase/migrations/20260504014254_fix_admin_demo_isolation.sql
DROP POLICY IF EXISTS "users_select" ON public.users;
create policy "users_select" on public.users
for select to authenticated using (
  case
    when public.is_demo_user() then auth_user_id = auth.uid()
    else                             role != 'demo_admin'
  end
);

-- 3. THERAPY RECORDS

DROP POLICY IF EXISTS "therapy_records_select" ON public.therapy_records;
create policy "therapy_records_select" on public.therapy_records
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      (public.has_permission(lower(record_type), 'view'))
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 4. ATTENDANCE RECORDS (academic_select)

DROP POLICY IF EXISTS "academic_select" ON public.attendance_records;
create policy "academic_select" on public.attendance_records
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      public.has_permission('academic', 'view')
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 5. CONTACT LOGS

DROP POLICY IF EXISTS "contact_logs_select" ON public.contact_logs;
create policy "contact_logs_select" on public.contact_logs
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      (public.has_permission('social', 'view') or public.has_permission('behavior', 'view'))
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 6. MILESTONES

DROP POLICY IF EXISTS "milestones_select" ON public.milestones;
create policy "milestones_select" on public.milestones
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      public.has_permission('academic', 'view')
      and exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 7. STUDENT GOALS

DROP POLICY IF EXISTS "student_goals_select" ON public.student_goals;
create policy "student_goals_select" on public.student_goals
for select to authenticated
using (
  case
    when public.is_demo_user() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id = public.get_my_demo_tenant_id()
      )
    when public.is_admin() then
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
    else
      exists (
        select 1 from public.students s
        where s.id = student_id and s.demo_tenant_id is null
      )
  end
);

-- 8. STUDENT GOAL SCORES


-- From supabase/migrations/20260505100000_training_library_tenant_isolation.sql
DROP POLICY IF EXISTS "training_library_select" ON public.training_library;
CREATE POLICY "training_library_select" ON public.training_library
  FOR SELECT TO authenticated
  USING (
    CASE
      WHEN public.is_demo_user() THEN demo_tenant_id = public.get_my_demo_tenant_id()
      ELSE                             demo_tenant_id IS NULL
    END
  );

-- 4. INSERT
--    demo_admin : allowed for any type within their tenant
--                 (they role-switch in the UI to experience any role)
--    real staff : must own the type via can_edit_training_library()

DROP POLICY IF EXISTS "training_library_insert" ON public.training_library;
CREATE POLICY "training_library_insert" ON public.training_library
  FOR INSERT TO authenticated
  WITH CHECK (
    CASE
      WHEN public.is_demo_user() THEN demo_tenant_id = public.get_my_demo_tenant_id()
      ELSE demo_tenant_id IS NULL AND public.can_edit_training_library(type)
    END
  );

-- 5. UPDATE

DROP POLICY IF EXISTS "training_library_update" ON public.training_library;
CREATE POLICY "training_library_update" ON public.training_library
  FOR UPDATE TO authenticated
  USING (
    CASE
      WHEN public.is_demo_user() THEN demo_tenant_id = public.get_my_demo_tenant_id()
      ELSE demo_tenant_id IS NULL AND public.can_edit_training_library(type)
    END
  );

-- 6. DELETE


-- From supabase/migrations/20260505132000_student_skill_ratings_tenant_isolation.sql
DROP POLICY IF EXISTS "skill_ratings_select" ON public.student_skill_ratings;
CREATE POLICY "skill_ratings_select" ON public.student_skill_ratings
  FOR SELECT TO authenticated
  USING (
    CASE
      WHEN public.is_demo_user() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = public.get_my_demo_tenant_id()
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
      WHEN public.is_demo_user() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = public.get_my_demo_tenant_id()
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
      WHEN public.is_demo_user() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = public.get_my_demo_tenant_id()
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
      WHEN public.is_demo_user() THEN
        EXISTS (
          SELECT 1
          FROM public.students s
          WHERE s.id = student_id
            AND s.demo_tenant_id = public.get_my_demo_tenant_id()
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