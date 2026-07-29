ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS video_status text,
  ADD COLUMN IF NOT EXISTS video_generation_id text,
  ADD COLUMN IF NOT EXISTS video_url text;