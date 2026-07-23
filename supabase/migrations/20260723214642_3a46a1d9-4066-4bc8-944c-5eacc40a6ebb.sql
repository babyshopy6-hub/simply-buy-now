
-- 1. Switch has_role to SECURITY INVOKER (relies on user_roles' own-row SELECT policy)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

-- 2. Revoke EXECUTE from anon/authenticated on trigger-only SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 3. Tighten order_items INSERT policy: require ownership by the authenticated user.
--    Guest (anon) inserts will go through the server function using the service role.
DROP POLICY IF EXISTS "Anyone insert order items for existing order" ON public.order_items;
DROP POLICY IF EXISTS "Guest creates order without user_id" ON public.orders;

CREATE POLICY "Users insert items for their own orders"
ON public.order_items
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND o.user_id = auth.uid()
  )
);
