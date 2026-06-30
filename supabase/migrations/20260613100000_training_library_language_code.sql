-- Case 41: language_code on training_library (zh-HK | en-US)

DO $$ BEGIN
  CREATE TYPE public.training_library_language AS ENUM ('zh-HK', 'en-US');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.training_library
  ADD COLUMN IF NOT EXISTS language_code public.training_library_language;

UPDATE public.training_library
SET language_code = 'zh-HK'
WHERE language_code IS NULL;

ALTER TABLE public.training_library
  ALTER COLUMN language_code SET DEFAULT 'zh-HK',
  ALTER COLUMN language_code SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_training_library_language_code
  ON public.training_library (language_code);

COMMENT ON COLUMN public.training_library.language_code IS
  'Locale of this row: zh-HK (繁體中文) or en-US (English). One row per language version.';
