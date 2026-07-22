
-- Fix search_path
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- Tighten guest order inserts
DROP POLICY IF EXISTS "Anyone can create an order" ON public.orders;
CREATE POLICY "Guest creates order without user_id" ON public.orders
  FOR INSERT TO anon WITH CHECK (user_id IS NULL);
CREATE POLICY "Authenticated creates own order" ON public.orders
  FOR INSERT TO authenticated WITH CHECK (user_id IS NULL OR user_id = auth.uid());

DROP POLICY IF EXISTS "Anyone insert order items" ON public.order_items;
CREATE POLICY "Anyone insert order items for existing order" ON public.order_items
  FOR INSERT TO anon, authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id));

-- Lock down handle_new_user (only trigger needs it)
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
