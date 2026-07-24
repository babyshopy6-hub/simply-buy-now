
CREATE TABLE public.hero_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  badge_text text NOT NULL DEFAULT 'PAIEMENT À LA LIVRAISON',
  title_part1 text NOT NULL DEFAULT 'Protégez votre maison avec les meilleures',
  title_highlight text NOT NULL DEFAULT 'solutions connectées',
  description text NOT NULL DEFAULT 'Découvrez nos caméras de surveillance, sonnettes connectées, serrures intelligentes et accessoires de sécurité. Livraison rapide partout en Côte d''Ivoire.',
  background_image_url text NOT NULL DEFAULT '',
  primary_button_text text NOT NULL DEFAULT 'DÉCOUVRIR LE CATALOGUE',
  primary_button_link text NOT NULL DEFAULT '#produits',
  secondary_button_text text NOT NULL DEFAULT 'NOUS CONTACTER',
  secondary_button_link text NOT NULL DEFAULT '/contact',
  primary_color text NOT NULL DEFAULT '#C9962C',
  background_overlay_color text NOT NULL DEFAULT '#0F1F1A',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.hero_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.hero_settings TO authenticated;
GRANT ALL ON public.hero_settings TO service_role;

ALTER TABLE public.hero_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads hero settings"
  ON public.hero_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins manage hero settings"
  ON public.hero_settings FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER hero_settings_updated_at
  BEFORE UPDATE ON public.hero_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.hero_settings (background_image_url)
VALUES ('/__l5e/assets-v1/cf87838f-c662-4312-8ef3-6b7b8c44ee64/hero-security.jpg');
