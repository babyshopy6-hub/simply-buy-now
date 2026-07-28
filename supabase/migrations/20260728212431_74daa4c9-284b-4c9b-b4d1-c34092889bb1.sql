
-- 1. Categories
CREATE TABLE public.product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.product_categories TO anon, authenticated;
GRANT ALL ON public.product_categories TO service_role;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads categories" ON public.product_categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage categories" ON public.product_categories FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_product_categories_updated BEFORE UPDATE ON public.product_categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Attributes
CREATE TABLE public.product_attributes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.product_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  input_type text NOT NULL DEFAULT 'select' CHECK (input_type IN ('select','color','text')),
  affects_variants boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, slug)
);
GRANT SELECT ON public.product_attributes TO anon, authenticated;
GRANT ALL ON public.product_attributes TO service_role;
ALTER TABLE public.product_attributes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads attributes" ON public.product_attributes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage attributes" ON public.product_attributes FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_product_attributes_updated BEFORE UPDATE ON public.product_attributes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Attribute values
CREATE TABLE public.product_attribute_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attribute_id uuid NOT NULL REFERENCES public.product_attributes(id) ON DELETE CASCADE,
  value text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attribute_id, value)
);
GRANT SELECT ON public.product_attribute_values TO anon, authenticated;
GRANT ALL ON public.product_attribute_values TO service_role;
ALTER TABLE public.product_attribute_values ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads attribute values" ON public.product_attribute_values FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage attribute values" ON public.product_attribute_values FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

-- 4. Product variants
CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku text,
  price int,
  stock int NOT NULL DEFAULT 0,
  options jsonb NOT NULL DEFAULT '{}'::jsonb,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_variants_product_id_idx ON public.product_variants(product_id);
GRANT SELECT ON public.product_variants TO anon, authenticated;
GRANT ALL ON public.product_variants TO service_role;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads variants of active products" ON public.product_variants FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_variants.product_id AND p.is_active = true));
CREATE POLICY "Admins read all variants" ON public.product_variants FOR SELECT TO authenticated USING (has_role(auth.uid(),'admin'));
CREATE POLICY "Admins manage variants" ON public.product_variants FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_product_variants_updated BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Extend products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.product_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS enabled_attributes jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 6. Seeds
INSERT INTO public.product_categories (name, slug, sort_order) VALUES
  ('Vêtements','vetements',10),
  ('Chaussures','chaussures',20),
  ('Électronique','electronique',30)
ON CONFLICT (slug) DO NOTHING;

-- Vêtements: Taille + Couleur
WITH cat AS (SELECT id FROM public.product_categories WHERE slug='vetements')
INSERT INTO public.product_attributes (category_id, name, slug, input_type, affects_variants, sort_order)
SELECT cat.id, x.name, x.slug, x.input_type, true, x.sort_order FROM cat, (VALUES
  ('Taille','taille','select',10),
  ('Couleur','couleur','color',20)
) AS x(name, slug, input_type, sort_order)
ON CONFLICT (category_id, slug) DO NOTHING;

-- Chaussures: Pointure + Couleur
WITH cat AS (SELECT id FROM public.product_categories WHERE slug='chaussures')
INSERT INTO public.product_attributes (category_id, name, slug, input_type, affects_variants, sort_order)
SELECT cat.id, x.name, x.slug, x.input_type, true, x.sort_order FROM cat, (VALUES
  ('Pointure','pointure','select',10),
  ('Couleur','couleur','color',20)
) AS x(name, slug, input_type, sort_order)
ON CONFLICT (category_id, slug) DO NOTHING;

-- Électronique: Couleur, Stockage (variantes), Garantie (non-variante)
WITH cat AS (SELECT id FROM public.product_categories WHERE slug='electronique')
INSERT INTO public.product_attributes (category_id, name, slug, input_type, affects_variants, sort_order)
SELECT cat.id, x.name, x.slug, x.input_type, x.affects, x.sort_order FROM cat, (VALUES
  ('Couleur','couleur','color',true,10),
  ('Stockage','stockage','select',true,20),
  ('Garantie','garantie','select',false,30)
) AS x(name, slug, input_type, affects, sort_order)
ON CONFLICT (category_id, slug) DO NOTHING;

-- Seed values
-- Taille (Vêtements)
INSERT INTO public.product_attribute_values (attribute_id, value, sort_order)
SELECT a.id, v.value, v.ord FROM public.product_attributes a
JOIN public.product_categories c ON c.id = a.category_id
CROSS JOIN (VALUES ('XS',10),('S',20),('M',30),('L',40),('XL',50),('XXL',60)) AS v(value, ord)
WHERE c.slug='vetements' AND a.slug='taille'
ON CONFLICT (attribute_id, value) DO NOTHING;

-- Pointure (Chaussures) 36..46
INSERT INTO public.product_attribute_values (attribute_id, value, sort_order)
SELECT a.id, gs::text, gs FROM public.product_attributes a
JOIN public.product_categories c ON c.id = a.category_id
CROSS JOIN generate_series(36,46) AS gs
WHERE c.slug='chaussures' AND a.slug='pointure'
ON CONFLICT (attribute_id, value) DO NOTHING;

-- Couleur (Vêtements, Chaussures, Électronique)
INSERT INTO public.product_attribute_values (attribute_id, value, meta, sort_order)
SELECT a.id, v.value, jsonb_build_object('hex', v.hex), v.ord
FROM public.product_attributes a
JOIN public.product_categories c ON c.id = a.category_id
CROSS JOIN (VALUES
  ('Noir','#000000',10),
  ('Blanc','#ffffff',20),
  ('Rouge','#dc2626',30),
  ('Bleu','#2563eb',40),
  ('Vert','#16a34a',50),
  ('Jaune','#eab308',60),
  ('Gris','#6b7280',70)
) AS v(value, hex, ord)
WHERE a.slug='couleur' AND c.slug IN ('vetements','chaussures','electronique')
ON CONFLICT (attribute_id, value) DO NOTHING;

-- Stockage (Électronique)
INSERT INTO public.product_attribute_values (attribute_id, value, sort_order)
SELECT a.id, v.value, v.ord FROM public.product_attributes a
JOIN public.product_categories c ON c.id = a.category_id
CROSS JOIN (VALUES ('64 Go',10),('128 Go',20),('256 Go',30),('512 Go',40),('1 To',50)) AS v(value, ord)
WHERE c.slug='electronique' AND a.slug='stockage'
ON CONFLICT (attribute_id, value) DO NOTHING;

-- Garantie (Électronique)
INSERT INTO public.product_attribute_values (attribute_id, value, sort_order)
SELECT a.id, v.value, v.ord FROM public.product_attributes a
JOIN public.product_categories c ON c.id = a.category_id
CROSS JOIN (VALUES ('6 mois',10),('1 an',20),('2 ans',30)) AS v(value, ord)
WHERE c.slug='electronique' AND a.slug='garantie'
ON CONFLICT (attribute_id, value) DO NOTHING;
