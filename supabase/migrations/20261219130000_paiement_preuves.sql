-- Paiement en ligne avec preuve (Wave / Orange Money / MTN MoMo / carte), vérifié à la main par l'admin.
-- Parcours :
--   1. le client commande et choisit « payer maintenant »  → payment_status = 'en_attente_paiement'
--   2. il paie par le lien et envoie l'ID de transaction   → 'a_verifier'   (client : « paiement envoyé, en attente de confirmation »)
--   3. l'admin vérifie dans son appli Wave Business         → 'paye'  ou  'non_recu' (le client peut renvoyer une preuve)
-- Les commandes payées à la livraison restent 'a_la_livraison'.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'livraison',
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'a_la_livraison',
  ADD COLUMN IF NOT EXISTS payment_txn_id text,
  ADD COLUMN IF NOT EXISTS payment_payer_phone text,
  ADD COLUMN IF NOT EXISTS payment_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_attempts integer NOT NULL DEFAULT 0;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('livraison', 'wave', 'orange', 'mtn', 'card'));
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('a_la_livraison', 'en_attente_paiement', 'a_verifier', 'paye', 'non_recu'));

-- Un même reçu ne peut servir qu'une seule fois.
CREATE UNIQUE INDEX IF NOT EXISTS orders_payment_txn_unique
  ON public.orders (lower(payment_txn_id)) WHERE payment_txn_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS orders_payment_status_idx ON public.orders (payment_status);

-- Le client prouve qu'il est bien le client : numéro de commande + son téléphone (8 derniers chiffres).
CREATE OR REPLACE FUNCTION public.order_phone_matches(p_stored text, p_given text)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT length(regexp_replace(coalesce(p_given,''), '\D', '', 'g')) >= 8
     AND right(regexp_replace(coalesce(p_stored,''), '\D', '', 'g'), 8)
       = right(regexp_replace(coalesce(p_given,''), '\D', '', 'g'), 8)
$$;

-- Statut visible par le client
CREATE OR REPLACE FUNCTION public.order_payment_status(p_order_number text, p_phone text)
RETURNS TABLE(order_number text, total integer, payment_method text, payment_status text,
              payment_txn_id text, payment_submitted_at timestamptz, payment_verified_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.order_number, o.total, o.payment_method, o.payment_status,
         o.payment_txn_id, o.payment_submitted_at, o.payment_verified_at
    FROM public.orders o
   WHERE o.order_number = p_order_number
     AND public.order_phone_matches(o.customer_phone, p_phone)
   LIMIT 1
$$;

-- Choix du moyen de paiement (ou retour au paiement à la livraison), tant que rien n'est payé
CREATE OR REPLACE FUNCTION public.order_choose_payment(p_order_number text, p_phone text, p_method text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_status text;
BEGIN
  IF p_method NOT IN ('livraison', 'wave', 'orange', 'mtn', 'card') THEN
    RAISE EXCEPTION 'Moyen de paiement inconnu';
  END IF;
  SELECT id, payment_status INTO v_id, v_status FROM public.orders
   WHERE order_number = p_order_number AND public.order_phone_matches(customer_phone, p_phone)
     AND status NOT IN ('annulee', 'livree');
  IF v_id IS NULL THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF v_status IN ('a_verifier', 'paye') THEN RAISE EXCEPTION 'Paiement déjà envoyé pour cette commande'; END IF;
  UPDATE public.orders
     SET payment_method = p_method,
         payment_status = CASE WHEN p_method = 'livraison' THEN 'a_la_livraison' ELSE 'en_attente_paiement' END
   WHERE id = v_id;
  RETURN CASE WHEN p_method = 'livraison' THEN 'a_la_livraison' ELSE 'en_attente_paiement' END;
END $$;

-- Envoi de la preuve de paiement par le client
CREATE OR REPLACE FUNCTION public.order_submit_payment(p_order_number text, p_phone text, p_txn_id text, p_payer_phone text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_status text; v_attempts integer; v_txn text;
BEGIN
  v_txn := btrim(coalesce(p_txn_id, ''));
  IF v_txn !~ '^[A-Za-z0-9_.-]{4,64}$' THEN
    RAISE EXCEPTION 'Référence de transaction invalide';
  END IF;
  IF length(coalesce(p_payer_phone, '')) > 30 THEN RAISE EXCEPTION 'Numéro invalide'; END IF;

  SELECT id, payment_status, payment_attempts INTO v_id, v_status, v_attempts FROM public.orders
   WHERE order_number = p_order_number AND public.order_phone_matches(customer_phone, p_phone)
     AND status NOT IN ('annulee', 'livree');
  IF v_id IS NULL THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF v_status NOT IN ('en_attente_paiement', 'non_recu') THEN
    RAISE EXCEPTION 'Aucun paiement en attente pour cette commande';
  END IF;
  IF v_attempts >= 5 THEN
    RAISE EXCEPTION 'Trop d''essais : contactez la boutique sur WhatsApp';
  END IF;
  IF EXISTS (SELECT 1 FROM public.orders WHERE lower(payment_txn_id) = lower(v_txn) AND id <> v_id) THEN
    RAISE EXCEPTION 'Cette référence a déjà été utilisée pour une autre commande';
  END IF;

  UPDATE public.orders
     SET payment_txn_id = v_txn,
         payment_payer_phone = nullif(btrim(coalesce(p_payer_phone, '')), ''),
         payment_submitted_at = now(),
         payment_status = 'a_verifier',
         payment_attempts = payment_attempts + 1
   WHERE id = v_id;
  RETURN 'a_verifier';
END $$;

REVOKE ALL ON FUNCTION public.order_payment_status(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.order_choose_payment(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.order_submit_payment(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.order_payment_status(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.order_choose_payment(text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.order_submit_payment(text, text, text, text) TO anon, authenticated, service_role;
