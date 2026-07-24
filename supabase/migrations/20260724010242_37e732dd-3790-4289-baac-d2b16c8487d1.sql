
CREATE OR REPLACE FUNCTION public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_address text,
  p_customer_notes text,
  p_shipping_fee integer,
  p_items jsonb
) RETURNS TABLE(order_number text, total integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_order_number text;
  v_subtotal integer := 0;
  v_total integer;
  v_item jsonb;
  v_uid uuid := auth.uid();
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

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_subtotal := v_subtotal + ((v_item->>'price')::int * (v_item->>'qty')::int);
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

  INSERT INTO public.order_items(order_id, product_slug, product_name, unit_price, quantity, image_url)
  SELECT
    v_order_id,
    (it->>'slug')::text,
    (it->>'name')::text,
    (it->>'price')::int,
    (it->>'qty')::int,
    nullif((it->>'image')::text, '')
  FROM jsonb_array_elements(p_items) AS it;

  RETURN QUERY SELECT v_order_number, v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.place_order(text, text, text, text, integer, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, text, integer, jsonb) TO anon, authenticated;
