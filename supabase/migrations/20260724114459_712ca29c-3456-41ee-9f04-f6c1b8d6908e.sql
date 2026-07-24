
-- 1. Rewrite place_order to fetch authoritative prices from products table
CREATE OR REPLACE FUNCTION public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_address text,
  p_customer_notes text,
  p_shipping_fee integer,
  p_items jsonb
)
RETURNS TABLE(order_number text, total integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_order_id uuid;
  v_order_number text;
  v_subtotal integer := 0;
  v_total integer;
  v_item jsonb;
  v_uid uuid := auth.uid();
  v_slug text;
  v_qty integer;
  v_prod record;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'items required';
  END IF;
  IF length(coalesce(p_customer_name,'')) < 2
     OR length(coalesce(p_customer_phone,'')) < 6
     OR length(coalesce(p_customer_address,'')) < 2 THEN
    RAISE EXCEPTION 'invalid customer info';
  END IF;
  IF p_shipping_fee < 0 THEN
    RAISE EXCEPTION 'invalid shipping fee';
  END IF;

  -- Validate items and compute subtotal from authoritative product prices
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_slug := (v_item->>'slug')::text;
    v_qty := (v_item->>'qty')::int;
    IF v_slug IS NULL OR v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'invalid item';
    END IF;
    SELECT id, name, price, image_url, is_active
      INTO v_prod
      FROM public.products
      WHERE slug = v_slug;
    IF NOT FOUND OR v_prod.is_active IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'product % is not available', v_slug;
    END IF;
    v_subtotal := v_subtotal + (v_prod.price * v_qty);
  END LOOP;

  v_total := v_subtotal + p_shipping_fee;
  v_order_number := 'BS-' || to_char(now(), 'YYMMDD') || '-' || lpad((floor(random()*100000))::text, 5, '0');

  INSERT INTO public.orders(
    order_number, user_id, customer_name, customer_phone, customer_address,
    customer_notes, subtotal, shipping_fee, total, status
  ) VALUES (
    v_order_number, v_uid, p_customer_name, p_customer_phone, p_customer_address,
    nullif(p_customer_notes, ''), v_subtotal, p_shipping_fee, v_total, 'nouvelle'
  ) RETURNING id INTO v_order_id;

  -- Insert order items using authoritative product data
  INSERT INTO public.order_items(order_id, product_slug, product_name, unit_price, quantity, image_url)
  SELECT
    v_order_id,
    p.slug,
    p.name,
    p.price,
    (it->>'qty')::int,
    p.image_url
  FROM jsonb_array_elements(p_items) AS it
  JOIN public.products p ON p.slug = (it->>'slug')::text
  WHERE p.is_active = true;

  RETURN QUERY SELECT v_order_number, v_total;
END;
$function$;

-- 2. Lock down SECURITY DEFINER functions: revoke broad EXECUTE, grant only where needed

-- handle_new_user: only invoked as auth trigger, not needed by any role
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- has_role: needed in RLS policies for authenticated users; not for anon
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- place_order: guest checkout needs it callable by anon and authenticated
REVOKE ALL ON FUNCTION public.place_order(text, text, text, text, integer, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, text, integer, jsonb) TO anon, authenticated, service_role;

-- set_updated_at: trigger only
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
