CREATE TABLE public.product_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  video_url text NOT NULL,
  storage_path text,
  mime_type text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_videos_product_idx ON public.product_videos(product_id, sort_order);
GRANT SELECT ON public.product_videos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_videos TO authenticated;
GRANT ALL ON public.product_videos TO service_role;
ALTER TABLE public.product_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads videos of active products" ON public.product_videos FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_videos.product_id AND p.is_active = true));
CREATE POLICY "Admins manage product videos" ON public.product_videos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER product_videos_set_updated_at BEFORE UPDATE ON public.product_videos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Admins upload gallery videos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-gallery-videos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update gallery videos" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-gallery-videos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete gallery videos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-gallery-videos' AND public.has_role(auth.uid(), 'admin'));