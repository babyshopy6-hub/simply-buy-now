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
  v_row record;
BEGIN
  v_name := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
  IF length(v_name) < 2 OR length(v_name) > 60 THEN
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

  INSERT INTO public.delivery_cities(zone_id, name, sort_order)
  VALUES (v_zone_id, v_name, v_count + 100)
  RETURNING delivery_cities.id, delivery_cities.name INTO v_row;

  RETURN QUERY SELECT v_row.id, v_row.name, true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.suggest_delivery_city(text, text) TO anon, authenticated;