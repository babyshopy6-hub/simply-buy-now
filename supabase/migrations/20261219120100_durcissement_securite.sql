-- Durcissement de sécurité BabiShop (2026-12-19)
-- Limites de taille vérifiées par la base elle-même : elles s'appliquent même si quelqu'un
-- contourne le site et appelle la base directement avec la clé publique.
-- NOT VALID : les lignes déjà enregistrées ne sont pas contrôlées, seules les nouvelles le sont.

-- 1) Commandes : pas de textes géants
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_text_lengths;
ALTER TABLE public.orders ADD CONSTRAINT orders_text_lengths CHECK (
  length(customer_name) <= 120
  AND length(customer_phone) <= 30
  AND length(customer_address) <= 300
  AND (customer_notes IS NULL OR length(customer_notes) <= 1000)
) NOT VALID;

-- 2) Lignes de commande : quantité raisonnable
ALTER TABLE public.order_items DROP CONSTRAINT IF EXISTS order_items_quantity_range;
ALTER TABLE public.order_items ADD CONSTRAINT order_items_quantity_range CHECK (quantity BETWEEN 1 AND 50) NOT VALID;

-- 3) Paniers suivis : pas de contenu géant
ALTER TABLE public.cart_sessions DROP CONSTRAINT IF EXISTS cart_sessions_items_size;
ALTER TABLE public.cart_sessions ADD CONSTRAINT cart_sessions_items_size CHECK (length(items::text) <= 20000) NOT VALID;

-- 4) Villes ajoutées par les clients : plafonnées (empêche de remplir la liste de déchets)
CREATE OR REPLACE FUNCTION public.suggest_delivery_city(p_zone_slug text, p_name text)
RETURNS TABLE(id uuid, name text, created boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_zone_id uuid;
  v_name text;
  v_existing record;
  v_count integer;
  v_recent integer;
  v_row record;
BEGIN
  v_name := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
  IF length(v_name) < 2 OR length(v_name) > 60 THEN
    RAISE EXCEPTION 'invalid city name';
  END IF;
  IF v_name ~ '[<>{}\\\[\]"`;=/]' THEN
    RAISE EXCEPTION 'invalid city name';
  END IF;

  SELECT dz.id INTO v_zone_id FROM public.delivery_zones dz
   WHERE dz.slug = p_zone_slug AND dz.is_active = true;
  IF v_zone_id IS NULL THEN
    RAISE EXCEPTION 'unknown delivery zone';
  END IF;

  SELECT dc.id, dc.name INTO v_existing FROM public.delivery_cities dc
   WHERE dc.zone_id = v_zone_id AND lower(dc.name) = lower(v_name) LIMIT 1;
  IF v_existing.id IS NOT NULL THEN
    RETURN QUERY SELECT v_existing.id, v_existing.name, false;
    RETURN;
  END IF;

  SELECT count(*) INTO v_count FROM public.delivery_cities dc WHERE dc.zone_id = v_zone_id;
  IF v_count >= 80 THEN
    RAISE EXCEPTION 'Liste des villes complète pour cette zone';
  END IF;

  SELECT count(*) INTO v_recent FROM public.delivery_cities dc
   WHERE dc.created_at > now() - interval '24 hours';
  IF v_recent >= 20 THEN
    RAISE EXCEPTION 'Trop de nouvelles villes aujourd''hui, réessayez demain';
  END IF;

  INSERT INTO public.delivery_cities(zone_id, name, sort_order)
  VALUES (v_zone_id, v_name, v_count + 100)
  RETURNING delivery_cities.id, delivery_cities.name INTO v_row;

  RETURN QUERY SELECT v_row.id, v_row.name, true;
END;
$$;
REVOKE ALL ON FUNCTION public.suggest_delivery_city(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.suggest_delivery_city(text, text) TO anon, authenticated;
