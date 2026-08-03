CREATE TABLE public.cart_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_key text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name text,
  customer_email text,
  customer_phone text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total integer NOT NULL DEFAULT 0,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  order_number text,
  ordered_at timestamptz,
  contacted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE, DELETE ON public.cart_sessions TO authenticated;
GRANT ALL ON public.cart_sessions TO service_role;

ALTER TABLE public.cart_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage cart sessions" ON public.cart_sessions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX cart_sessions_last_activity_idx ON public.cart_sessions (last_activity_at DESC);

CREATE TRIGGER cart_sessions_set_updated_at
  BEFORE UPDATE ON public.cart_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS contacted_at timestamptz;

CREATE POLICY "Admins update profiles" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.track_cart(
  p_session_key text,
  p_items jsonb,
  p_total integer,
  p_name text DEFAULT NULL,
  p_email text DEFAULT NULL,
  p_phone text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_session_key IS NULL OR length(p_session_key) < 8 OR length(p_session_key) > 64 THEN
    RAISE EXCEPTION 'invalid session key';
  END IF;

  INSERT INTO public.cart_sessions (
    session_key, user_id, customer_name, customer_email, customer_phone,
    items, total, last_activity_at
  ) VALUES (
    p_session_key, auth.uid(), nullif(left(coalesce(p_name,''),120),''),
    nullif(left(coalesce(p_email,''),160),''), nullif(left(coalesce(p_phone,''),40),''),
    coalesce(p_items, '[]'::jsonb), greatest(coalesce(p_total,0), 0), now()
  )
  ON CONFLICT (session_key) DO UPDATE SET
    user_id = coalesce(auth.uid(), public.cart_sessions.user_id),
    customer_name = coalesce(nullif(left(coalesce(p_name,''),120),''), public.cart_sessions.customer_name),
    customer_email = coalesce(nullif(left(coalesce(p_email,''),160),''), public.cart_sessions.customer_email),
    customer_phone = coalesce(nullif(left(coalesce(p_phone,''),40),''), public.cart_sessions.customer_phone),
    items = coalesce(p_items, '[]'::jsonb),
    total = greatest(coalesce(p_total,0), 0),
    last_activity_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.track_cart(text, jsonb, integer, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_cart(text, jsonb, integer, text, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_cart_ordered(p_session_key text, p_order_number text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.cart_sessions
     SET order_number = p_order_number,
         ordered_at = now(),
         last_activity_at = now()
   WHERE session_key = p_session_key;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_cart_ordered(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_cart_ordered(text, text) TO anon, authenticated, service_role;