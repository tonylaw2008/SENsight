-- Default item_id on manual insert when not provided
ALTER TABLE public.training_library
  ALTER COLUMN item_id SET DEFAULT gen_random_uuid();
