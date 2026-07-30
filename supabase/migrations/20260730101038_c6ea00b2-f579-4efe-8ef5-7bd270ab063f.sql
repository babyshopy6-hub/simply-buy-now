ALTER TABLE public.product_categories ADD COLUMN IF NOT EXISTS image_url text;

GRANT SELECT ON public.product_categories TO anon;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'product_categories'
      AND policyname = 'product_categories_public_read'
  ) THEN
    CREATE POLICY "product_categories_public_read"
      ON public.product_categories FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;
END $$;