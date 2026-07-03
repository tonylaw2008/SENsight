-- Part 3 Case 38: skill dimension master data
-- Part 3 Case 311: dynamic / static watch groups

CREATE TABLE IF NOT EXISTS public.skill_dimensions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type         text NOT NULL,
  name         text NOT NULL,
  sort_order   integer NOT NULL DEFAULT 0,
  is_active    boolean NOT NULL DEFAULT true,
  created_date timestamptz NOT NULL DEFAULT now(),
  updated_date timestamptz NOT NULL DEFAULT now(),
  UNIQUE (type, name)
);

CREATE INDEX IF NOT EXISTS idx_skill_dimensions_type ON public.skill_dimensions(type);

DROP TRIGGER IF EXISTS skill_dimensions_updated ON public.skill_dimensions;
CREATE TRIGGER skill_dimensions_updated
  BEFORE UPDATE ON public.skill_dimensions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_date();

ALTER TABLE public.skill_dimensions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "skill_dimensions_select" ON public.skill_dimensions;
CREATE POLICY "skill_dimensions_select" ON public.skill_dimensions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "skill_dimensions_insert" ON public.skill_dimensions;
CREATE POLICY "skill_dimensions_insert" ON public.skill_dimensions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "skill_dimensions_update" ON public.skill_dimensions;
CREATE POLICY "skill_dimensions_update" ON public.skill_dimensions
  FOR UPDATE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "skill_dimensions_delete" ON public.skill_dimensions;
CREATE POLICY "skill_dimensions_delete" ON public.skill_dimensions
  FOR DELETE TO authenticated
  USING (public.is_admin());

ALTER TABLE public.student_skill_ratings
  ADD COLUMN IF NOT EXISTS skill_dimension_id uuid REFERENCES public.skill_dimensions(id) ON DELETE SET NULL;

ALTER TABLE public.watch_groups
  ADD COLUMN IF NOT EXISTS group_mode text NOT NULL DEFAULT 'static',
  ADD COLUMN IF NOT EXISTS filter_definition jsonb,
  ADD COLUMN IF NOT EXISTS last_computed_at timestamptz;

ALTER TABLE public.watch_groups
  DROP CONSTRAINT IF EXISTS watch_groups_group_mode_check;

ALTER TABLE public.watch_groups
  ADD CONSTRAINT watch_groups_group_mode_check
  CHECK (group_mode IN ('static', 'dynamic'));

-- Seed default dimensions (idempotent)
INSERT INTO public.skill_dimensions (type, name, sort_order) VALUES
  ('PT', '粗大動作', 1),
  ('PT', '平衡感', 2),
  ('PT', '肌力', 3),
  ('OT', '精細肌肉', 1),
  ('OT', '手眼協調', 2),
  ('OT', '感官統合', 3),
  ('ST', '語言表達', 1),
  ('ST', '構音', 2),
  ('ST', '溝通意圖', 3),
  ('班主任', '課堂參與', 1),
  ('班主任', '同儕互動', 2)
ON CONFLICT (type, name) DO NOTHING;
