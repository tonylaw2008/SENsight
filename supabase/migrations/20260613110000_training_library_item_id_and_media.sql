-- Case 41/43: item_id logical grouping + media attachments

ALTER TABLE public.training_library
  ADD COLUMN IF NOT EXISTS item_id uuid;

UPDATE public.training_library
SET item_id = gen_random_uuid()
WHERE item_id IS NULL;

ALTER TABLE public.training_library
  ALTER COLUMN item_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_training_library_item_lang
  ON public.training_library (item_id, language_code);

CREATE INDEX IF NOT EXISTS idx_training_library_type_lang
  ON public.training_library (type, language_code);

CREATE INDEX IF NOT EXISTS idx_training_library_item_id
  ON public.training_library (item_id);

CREATE TABLE IF NOT EXISTS public.training_library_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_item_id uuid NOT NULL REFERENCES public.training_library(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  storage_path text NOT NULL,
  mime_type text,
  file_size bigint,
  media_kind text,
  title text,
  sort_order integer NOT NULL DEFAULT 0,
  uploaded_by uuid,
  created_date timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_training_library_media_item
  ON public.training_library_media (training_item_id, sort_order, created_date DESC);
