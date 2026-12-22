-- BABI (robot Telegram) : guichets dans la base, protégés par son mot de passe.
--
-- Le site publié n'a pas accès à la clé service_role. BABI passe donc par ces fonctions,
-- appelées avec la clé publique, et chacune vérifie d'abord le mot de passe de BABI (BABI_SECRET).
-- Seule l'empreinte SHA-256 du mot de passe est stockée, dans une table que personne ne peut lire.
-- Pour changer de mot de passe : UPDATE public.babi_settings SET key_hash = '<sha256 hex>' WHERE id = 1;

CREATE TABLE IF NOT EXISTS public.babi_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  key_hash text NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.babi_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.babi_settings FROM anon, authenticated;

INSERT INTO public.babi_settings (id, key_hash)
VALUES (1, '941abd05b844f4ffc97306381b49ee943889679150563628afd785bfbe1fa9ff')
ON CONFLICT (id) DO UPDATE SET key_hash = EXCLUDED.key_hash, updated_at = now();

-- Vérification du mot de passe (usage interne).
CREATE OR REPLACE FUNCTION public.babi_check(p_key text)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hash text;
BEGIN
  SELECT key_hash INTO v_hash FROM public.babi_settings WHERE id = 1;
  IF v_hash IS NULL OR p_key IS NULL OR length(p_key) < 24
     OR encode(sha256(convert_to(p_key, 'UTF8')), 'hex') <> v_hash THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.babi_check(text) FROM PUBLIC, anon, authenticated;

-- Une commande et ses articles, au format attendu par BABI (usage interne).
CREATE OR REPLACE FUNCTION public.babi_order_json(p_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', o.id, 'order_number', o.order_number,
    'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
    'customer_address', o.customer_address, 'customer_notes', o.customer_notes,
    'subtotal', o.subtotal, 'shipping_fee', o.shipping_fee, 'total', o.total,
    'status', o.status, 'payment_method', o.payment_method, 'payment_status', o.payment_status,
    'payment_txn_id', o.payment_txn_id, 'payment_payer_phone', o.payment_payer_phone,
    'delivery_zone', o.delivery_zone, 'created_at', o.created_at,
    'order_items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'product_name', i.product_name, 'product_slug', i.product_slug, 'quantity', i.quantity,
        'unit_price', i.unit_price, 'image_url', i.image_url, 'options', i.options
      ) ORDER BY i.created_at)
      FROM public.order_items i WHERE i.order_id = o.id
    ), '[]'::jsonb)
  )
  FROM public.orders o WHERE o.id = p_id;
$$;
REVOKE ALL ON FUNCTION public.babi_order_json(uuid) FROM PUBLIC, anon, authenticated;

-- Lire des commandes : p_mode = 'id' | 'number' | 'pending' (à valider) | 'to_check' (paiement à vérifier).
CREATE OR REPLACE FUNCTION public.babi_orders(p_key text, p_mode text, p_value text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ids uuid[];
BEGIN
  PERFORM public.babi_check(p_key);
  IF p_mode = 'id' THEN
    SELECT array_agg(id) INTO v_ids FROM public.orders WHERE id::text = p_value;
  ELSIF p_mode = 'number' THEN
    SELECT array_agg(id) INTO v_ids FROM public.orders WHERE order_number = p_value;
  ELSIF p_mode = 'pending' THEN
    SELECT array_agg(id ORDER BY created_at) INTO v_ids
      FROM (SELECT id, created_at FROM public.orders WHERE status = 'nouvelle' ORDER BY created_at LIMIT 5) t;
  ELSIF p_mode = 'to_check' THEN
    SELECT array_agg(id ORDER BY created_at) INTO v_ids
      FROM (SELECT id, created_at FROM public.orders WHERE payment_status = 'a_verifier' ORDER BY created_at LIMIT 5) t;
  ELSE
    RAISE EXCEPTION 'mode inconnu';
  END IF;
  RETURN COALESCE((SELECT jsonb_agg(public.babi_order_json(x) ORDER BY ord) FROM unnest(v_ids) WITH ORDINALITY AS u(x, ord)), '[]'::jsonb);
END;
$$;

-- Produits presque épuisés.
CREATE OR REPLACE FUNCTION public.babi_low_stock(p_key text, p_min integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.babi_check(p_key);
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object('name', name, 'stock', stock) ORDER BY stock, name)
    FROM (SELECT name, stock FROM public.products WHERE is_active AND stock <= p_min ORDER BY stock, name LIMIT 15) p
  ), '[]'::jsonb);
END;
$$;

-- Chiffres du jour.
CREATE OR REPLACE FUNCTION public.babi_summary(p_key text, p_since timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.babi_check(p_key);
  RETURN jsonb_build_object(
    'today', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('total', total, 'status', status, 'payment_status', payment_status))
      FROM public.orders WHERE created_at >= p_since
    ), '[]'::jsonb),
    'waiting', (SELECT count(*) FROM public.orders WHERE status = 'nouvelle'),
    'to_check', (SELECT count(*) FROM public.orders WHERE payment_status = 'a_verifier')
  );
END;
$$;

-- Valider / refuser une commande nouvelle.
CREATE OR REPLACE FUNCTION public.babi_set_status(p_key text, p_id uuid, p_to text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_n integer;
BEGIN
  PERFORM public.babi_check(p_key);
  IF p_to NOT IN ('confirmee', 'annulee') THEN
    RAISE EXCEPTION 'statut refusé';
  END IF;
  UPDATE public.orders SET status = p_to::public.order_status
   WHERE id = p_id AND status = 'nouvelle';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END;
$$;

-- Paiement reçu / pas reçu (même règle que l'admin : reçu sur une commande nouvelle → confirmée).
CREATE OR REPLACE FUNCTION public.babi_set_payment(p_key text, p_id uuid, p_status text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_n integer;
BEGIN
  PERFORM public.babi_check(p_key);
  IF p_status NOT IN ('paye', 'non_recu') THEN
    RAISE EXCEPTION 'paiement refusé';
  END IF;
  UPDATE public.orders
     SET payment_status = p_status,
         payment_verified_at = CASE WHEN p_status = 'paye' THEN now() ELSE NULL END,
         status = CASE WHEN p_status = 'paye' AND status = 'nouvelle' THEN 'confirmee'::public.order_status ELSE status END
   WHERE id = p_id AND payment_status IN ('a_verifier', 'en_attente_paiement', 'non_recu');
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.babi_orders(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.babi_low_stock(text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.babi_summary(text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.babi_set_status(text, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.babi_set_payment(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.babi_orders(text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.babi_low_stock(text, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.babi_summary(text, timestamptz) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.babi_set_status(text, uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.babi_set_payment(text, uuid, text) TO anon, authenticated, service_role;
