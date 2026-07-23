DROP POLICY IF EXISTS "Anyone insert order items for existing order" ON public.order_items;
REVOKE INSERT ON public.order_items FROM anon;
REVOKE INSERT ON public.orders FROM anon;
DROP POLICY IF EXISTS "Guest creates order without user_id" ON public.orders;