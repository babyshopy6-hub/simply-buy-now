CREATE POLICY "Read gallery videos of active products" ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'product-gallery-videos' AND (
      public.has_role(auth.uid(), 'admin') OR EXISTS (
        SELECT 1 FROM public.product_videos v JOIN public.products p ON p.id = v.product_id
        WHERE v.storage_path = storage.objects.name AND p.is_active = true
      )
    )
  );