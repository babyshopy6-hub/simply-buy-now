
-- Restore guest checkout via RLS (COD shop with guest orders).
CREATE POLICY "Guest creates order without user_id" ON public.orders
FOR INSERT TO anon WITH CHECK (user_id IS NULL);

CREATE POLICY "Anyone insert order items for existing order" ON public.order_items
FOR INSERT TO anon, authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id)
);
