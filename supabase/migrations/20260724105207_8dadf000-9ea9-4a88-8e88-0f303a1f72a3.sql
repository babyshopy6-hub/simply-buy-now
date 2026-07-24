
-- Allow admins to manage branding assets; allow anyone to read (via signed URLs, so this is a safety net)
CREATE POLICY "Admins manage branding" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'branding' AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (bucket_id = 'branding' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone reads branding" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'branding');
