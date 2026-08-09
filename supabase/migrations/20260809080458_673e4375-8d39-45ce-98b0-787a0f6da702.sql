ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS shipping_type text NOT NULL DEFAULT 'calcule',
  ADD COLUMN IF NOT EXISTS shipping_cost integer,
  ADD COLUMN IF NOT EXISTS weight numeric,
  ADD COLUMN IF NOT EXISTS delivery_zones jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS estimated_delivery_time text,
  ADD COLUMN IF NOT EXISTS free_shipping boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.place_order(p_customer_name text, p_customer_phone text, p_customer_address text, p_customer_notes text, p_shipping_fee integer, p_items jsonb, p_honeypot text DEFAULT NULL::text, p_client_ip text DEFAULT NULL::text)
 RETURNS TABLE(order_number text, total integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_order_id uuid;
  v_order_number text;
  v_subtotal integer := 0;
  v_shipping integer := 0;
  v_use_global boolean := false;
  v_total integer;
  v_item jsonb;
  v_uid uuid := auth.uid();
  v_slug text;
  v_qty integer;
  v_prod record;
  v_ip inet;
  v_recent_count integer;
BEGIN
  IF p_honeypot IS NOT NULL AND length(trim(p_honeypot)) > 0 THEN
    RETURN QUERY SELECT
      ('BS-' || to_char(now(), 'YYMMDD') || '-' || lpad((floor(random()*100000))::text, 5, '0'))::text,
      0::integer;
    RETURN;
  END IF;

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

  BEGIN
    v_ip := nullif(p_client_ip, '')::inet;
  EXCEPTION WHEN OTHERS THEN
    v_ip := NULL;
  END;

  SELECT count(*) INTO v_recent_count
    FROM public.orders
   WHERE created_at > now() - interval '10 minutes'
     AND (
       customer_phone = p_customer_phone
       OR (v_ip IS NOT NULL AND client_ip = v_ip)
     );
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Trop de commandes récentes, réessayez dans quelques minutes';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_slug := (v_item->>'slug')::text;
    v_qty := (v_item->>'qty')::int;
    IF v_slug IS NULL OR v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'invalid item';
    END IF;
    SELECT id, name, price, image_url, is_active, shipping_type, shipping_cost, free_shipping
      INTO v_prod
      FROM public.products
      WHERE slug = v_slug;
    IF NOT FOUND OR v_prod.is_active IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'product % is not available', v_slug;
    END IF;
    v_subtotal := v_subtotal + (v_prod.price * v_qty);

    IF v_prod.free_shipping IS TRUE OR v_prod.shipping_type = 'gratuit' THEN
      NULL;
    ELSIF v_prod.shipping_type = 'fixe' THEN
      v_shipping := v_shipping + coalesce(v_prod.shipping_cost, 0);
    ELSE
      v_use_global := true;
    END IF;
  END LOOP;

  IF v_use_global THEN
    v_shipping := v_shipping + p_shipping_fee;
  END IF;

  v_total := v_subtotal + v_shipping;
  v_order_number := 'BS-' || to_char(now(), 'YYMMDD') || '-' || lpad((floor(random()*100000))::text, 5, '0');

  INSERT INTO public.orders(
    order_number, user_id, customer_name, customer_phone, customer_address,
    customer_notes, subtotal, shipping_fee, total, status, client_ip
  ) VALUES (
    v_order_number, v_uid, p_customer_name, p_customer_phone, p_customer_address,
    nullif(p_customer_notes, ''), v_subtotal, v_shipping, v_total, 'nouvelle', v_ip
  ) RETURNING id INTO v_order_id;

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