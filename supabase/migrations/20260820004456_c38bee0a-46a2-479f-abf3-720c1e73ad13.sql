-- 1. Zones de livraison gérables depuis l'admin
CREATE TABLE public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  carrier_name text NOT NULL DEFAULT '',
  fee integer NOT NULL DEFAULT 0,
  eta text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.delivery_zones TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_zones TO authenticated;
GRANT ALL ON public.delivery_zones TO service_role;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads delivery zones" ON public.delivery_zones FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage delivery zones" ON public.delivery_zones FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER delivery_zones_set_updated_at BEFORE UPDATE ON public.delivery_zones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.delivery_cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id uuid NOT NULL REFERENCES public.delivery_zones(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.delivery_cities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_cities TO authenticated;
GRANT ALL ON public.delivery_cities TO service_role;
ALTER TABLE public.delivery_cities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads delivery cities" ON public.delivery_cities FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage delivery cities" ON public.delivery_cities FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2. Options choisies par le client sur les lignes de commande + zone sur la commande
ALTER TABLE public.order_items ADD COLUMN options jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.orders ADD COLUMN delivery_zone text;
ALTER TABLE public.orders ADD COLUMN delivery_carrier text;

-- 3. Données initiales
INSERT INTO public.delivery_zones (name, slug, carrier_name, fee, eta, sort_order) VALUES
  ('Abidjan', 'abidjan', 'BabiShop Express', 2000, '24-48h', 0),
  ('Intérieur du pays', 'interieur', 'UTB / Transport National', 3000, '3-5 jours', 1);

INSERT INTO public.delivery_cities (zone_id, name, sort_order)
SELECT z.id, c.name, c.ord FROM public.delivery_zones z
JOIN (VALUES
  ('Abobo',0),('Adjamé',1),('Attécoubé',2),('Cocody',3),('Koumassi',4),('Marcory',5),
  ('Plateau',6),('Port-Bouët',7),('Treichville',8),('Yopougon',9),('Bingerville',10),('Songon',11),('Anyama',12)
) AS c(name, ord) ON z.slug = 'abidjan';

INSERT INTO public.delivery_cities (zone_id, name, sort_order)
SELECT z.id, c.name, c.ord FROM public.delivery_zones z
JOIN (VALUES
  ('Bouaké',0),('Yamoussoukro',1),('Daloa',2),('Korhogo',3),('San-Pédro',4),('Man',5),
  ('Gagnoa',6),('Divo',7),('Abengourou',8),('Bondoukou',9),('Séguéla',10),('Odienné',11),
  ('Soubré',12),('Dabou',13),('Grand-Bassam',14),('Agboville',15),('Bouaflé',16),('Katiola',17)
) AS c(name, ord) ON z.slug = 'interieur';

-- 4. place_order : options par ligne + zone de livraison validée côté serveur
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
  v_zone record;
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
    SELECT name, carrier_name, fee INTO v_zone
      FROM public.delivery_zones WHERE slug = p_zone_slug AND is_active = true;
    IF FOUND THEN
      v_global_fee := v_zone.fee;
    END IF;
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
    v_zone.name, v_zone.carrier_name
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