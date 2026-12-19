GRANT EXECUTE ON FUNCTION public.get_payment_value(text) TO anon, authenticated;
ALTER FUNCTION public.order_phone_matches(text, text) SET search_path = public;