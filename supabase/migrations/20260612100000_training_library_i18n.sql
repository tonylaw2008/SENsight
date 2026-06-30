-- Case 41 / 46: bilingual fields on training_library

ALTER TABLE public.training_library
  ADD COLUMN IF NOT EXISTS stage_en text,
  ADD COLUMN IF NOT EXISTS category_en text,
  ADD COLUMN IF NOT EXISTS title_en text,
  ADD COLUMN IF NOT EXISTS description_en text,
  ADD COLUMN IF NOT EXISTS method_en text;
