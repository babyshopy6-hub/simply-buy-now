-- Moyens de paiement (pay_wave, pay_orange, pay_mtn, pay_card) : plus lisibles par le public.
-- Le site les lit uniquement côté serveur via get_payment_value(), au moment du clic.
-- Les administrateurs continuent de les voir et de les modifier (politique « Admins manage settings »).

DROP POLICY IF EXISTS "Anyone reads settings" ON public.site_settings;
DROP POLICY IF EXISTS "Anyone reads public settings" ON public.site_settings;
CREATE POLICY "Anyone reads public settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (key NOT LIKE 'pay\_%');

CREATE OR REPLACE FUNCTION public.get_payment_value(_method text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT value #>> '{}'
  FROM public.site_settings
  WHERE _method IN ('wave', 'orange', 'mtn', 'card')
    AND key = 'pay_' || _method
$$;

REVOKE ALL ON FUNCTION public.get_payment_value(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_payment_value(text) TO anon, authenticated, service_role;
