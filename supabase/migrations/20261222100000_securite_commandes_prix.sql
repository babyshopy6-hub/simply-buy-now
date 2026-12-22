-- Sécurité des commandes BabiShop (2026-12-22)
--
-- 1) Faille corrigée : un client CONNECTÉ pouvait écrire une commande directement dans la base
--    (sans passer par place_order) avec le prix, le total et le statut de paiement de son choix.
--    Désormais, la SEULE façon de créer une commande est place_order, qui relit les prix
--    dans la table des produits. Personne ne peut plus insérer dans orders / order_items à la main.
DROP POLICY IF EXISTS "Authenticated creates own order" ON public.orders;
DROP POLICY IF EXISTS "Anyone can create an order" ON public.orders;
DROP POLICY IF EXISTS "Guest creates order without user_id" ON public.orders;
DROP POLICY IF EXISTS "Users insert items for their own orders" ON public.order_items;
DROP POLICY IF EXISTS "Anyone insert order items" ON public.order_items;
DROP POLICY IF EXISTS "Anyone insert order items for existing order" ON public.order_items;
REVOKE INSERT ON public.orders FROM anon, authenticated;
REVOKE INSERT ON public.order_items FROM anon, authenticated;

-- 2) Frais de livraison : sans zone de livraison reconnue, le client ne peut plus envoyer
--    un frais plus bas que le tarif de la boutique (Paramètres > Frais de livraison, 2000 F par défaut).
--    Avec une zone, c'est toujours le tarif de la zone qui fait foi (inchangé).
CREATE OR REPLACE FUNCTION public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_address text,
  p_customer_notes text,
  p_shipping_fee integer,
  p_items jsonb,
  p_honeypot text DEFAULT NULL::text,
  p_client_ip text DEFAULT NULL::text,
  p_zone_slug text DEFAULT NULL::text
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
  v_shipping integer := 0;
  v_use_global boolean := false;
  v_global_fee integer := greatest(coalesce(p_shipping_fee, 0), 0);
  v_total integer;
  v_item jsonb;
  v_uid uuid := auth.uid();
  v_slug text;
  v_qty integer;
  v_prod record;
  v_ip inet;
  v_recent_count integer;
  v_zone_found boolean := false;
  v_zone_name text;
  v_zone_carrier text;
  v_zone_fee integer;
  v_default_fee integer;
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

  -- Le tarif de la zone fait foi (le client ne peut pas le modifier)
  IF p_zone_slug IS NOT NULL AND length(p_zone_slug) > 0 THEN
    SELECT dz.name, dz.carrier_name, dz.fee INTO v_zone_name, v_zone_carrier, v_zone_fee
      FROM public.delivery_zones dz WHERE dz.slug = p_zone_slug AND dz.is_active = true;
    v_zone_found := FOUND;
  END IF;

  IF v_zone_found THEN
    v_global_fee := coalesce(v_zone_fee, 0);
  ELSE
    -- Pas de zone reconnue : jamais moins que le tarif de livraison de la boutique.
    BEGIN
      SELECT nullif(btrim(s.value #>> '{}'), '')::integer INTO v_default_fee
        FROM public.site_settings s WHERE s.key = 'shipping_fee';
    EXCEPTION WHEN OTHERS THEN
      v_default_fee := NULL;
    END;
    v_global_fee := greatest(v_global_fee, coalesce(v_default_fee, 2000));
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
    v_shipping := v_shipping + v_global_fee;
  END IF;

  v_total := v_subtotal + v_shipping;
  v_order_number := 'BS-' || to_char(now(), 'YYMMDD') || '-' || lpad((floor(random()*100000))::text, 5, '0');

  INSERT INTO public.orders(
    order_number, user_id, customer_name, customer_phone, customer_address,
    customer_notes, subtotal, shipping_fee, total, status, client_ip,
    delivery_zone, delivery_carrier
  ) VALUES (
    v_order_number, v_uid, p_customer_name, p_customer_phone, p_customer_address,
    nullif(p_customer_notes, ''), v_subtotal, v_shipping, v_total, 'nouvelle', v_ip,
    v_zone_name, v_zone_carrier
  ) RETURNING id INTO v_order_id;

  INSERT INTO public.order_items(order_id, product_slug, product_name, unit_price, quantity, image_url, options)
  SELECT
    v_order_id,
    p.slug,
    p.name,
    p.price,
    (it->>'qty')::int,
    p.image_url,
    coalesce(it->'options', '{}'::jsonb)
  FROM jsonb_array_elements(p_items) AS it
  JOIN public.products p ON p.slug = (it->>'slug')::text
  WHERE p.is_active = true;

  RETURN QUERY SELECT v_order_number, v_total;
END;
$function$;

REVOKE ALL ON FUNCTION public.place_order(text, text, text, text, integer, jsonb, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, text, integer, jsonb, text, text, text) TO anon, authenticated, service_role;
