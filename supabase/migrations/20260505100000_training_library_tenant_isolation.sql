-- ============================================================
-- Training Library: tenant isolation for demo_admin accounts
-- Timestamp: 20260505100000
--
-- Problems fixed:
--   1. training_library had no demo_tenant_id column, so all
--      users (real school + every demo_admin) shared the same
--      rows — violating the per-tenant sandbox guarantee.
--   2. can_edit_training_library() did not include demo_admin,
--      so demo_admin users were silently blocked from INSERT /
--      UPDATE / DELETE even though the UI showed edit buttons.
--
-- Strategy (mirrors students / watch_groups pattern):
--   • NULL  demo_tenant_id → real school data
--   • uuid  demo_tenant_id → belongs to that demo_admin's sandbox
--   • Reuse the existing set_demo_tenant_id() trigger function
--     (already handles auto-stamping on INSERT).
-- ============================================================

-- 1. Add column + index
ALTER TABLE public.training_library
  ADD COLUMN IF NOT EXISTS demo_tenant_id uuid;

CREATE INDEX IF NOT EXISTS idx_training_library_demo_tenant
  ON public.training_library(demo_tenant_id);

-- 2. Auto-stamp demo_tenant_id on INSERT (reuses shared trigger fn)
DROP TRIGGER IF EXISTS training_library_set_demo_tenant ON public.training_library;
CREATE TRIGGER training_library_set_demo_tenant
  BEFORE INSERT ON public.training_library
  FOR EACH ROW EXECUTE FUNCTION public.set_demo_tenant_id();

-- 3. SELECT — each user sees only their slice
DROP POLICY IF EXISTS "training_library_select" ON public.training_library;
CREATE POLICY "training_library_select" ON public.training_library
  FOR SELECT TO authenticated
  USING (
    CASE
      WHEN public.is_demo_admin() THEN demo_tenant_id = auth.uid()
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
      WHEN public.is_demo_admin() THEN demo_tenant_id = auth.uid()
      ELSE demo_tenant_id IS NULL AND public.can_edit_training_library(type)
    END
  );

-- 5. UPDATE
DROP POLICY IF EXISTS "training_library_update" ON public.training_library;
CREATE POLICY "training_library_update" ON public.training_library
  FOR UPDATE TO authenticated
  USING (
    CASE
      WHEN public.is_demo_admin() THEN demo_tenant_id = auth.uid()
      ELSE demo_tenant_id IS NULL AND public.can_edit_training_library(type)
    END
  );

-- 6. DELETE
DROP POLICY IF EXISTS "training_library_delete" ON public.training_library;
CREATE POLICY "training_library_delete" ON public.training_library
  FOR DELETE TO authenticated
  USING (
    CASE
      WHEN public.is_demo_admin() THEN demo_tenant_id = auth.uid()
      ELSE demo_tenant_id IS NULL AND public.can_edit_training_library(type)
    END
  );
