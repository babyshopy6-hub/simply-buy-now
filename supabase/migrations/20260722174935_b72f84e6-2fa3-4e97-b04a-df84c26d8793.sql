
-- Add documents column to products
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS documents JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Storage policies on products bucket: authenticated admins manage, everyone can read
DROP POLICY IF EXISTS "products bucket read" ON storage.objects;
DROP POLICY IF EXISTS "products bucket admin insert" ON storage.objects;
DROP POLICY IF EXISTS "products bucket admin update" ON storage.objects;
DROP POLICY IF EXISTS "products bucket admin delete" ON storage.objects;

CREATE POLICY "products bucket read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'products');

CREATE POLICY "products bucket admin insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'products' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "products bucket admin update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'products' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "products bucket admin delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'products' AND public.has_role(auth.uid(), 'admin'));
