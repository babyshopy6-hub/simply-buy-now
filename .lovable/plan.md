# Attributs & variantes dynamiques par catégorie

## Objectif
Permettre à chaque catégorie de définir ses propres attributs (Taille, Couleur, Pointure, Garantie…), les afficher dynamiquement dans le formulaire produit, et générer un tableau de variantes avec stock par combinaison.

## 1. Schéma de base de données

Quatre nouvelles tables + un champ sur `products`.

```text
product_categories
  id (uuid PK)
  name (text, unique)          ex: "Vêtements"
  slug (text, unique)          ex: "vetements"
  sort_order (int)
  created_at, updated_at

product_attributes
  id (uuid PK)
  category_id (uuid FK → product_categories, on delete cascade)
  name (text)                  ex: "Taille", "Couleur", "Pointure"
  slug (text)                  ex: "taille"
  input_type (text)            'select' | 'color' | 'text'
  affects_variants (bool)      true → participe à la génération de variantes
  sort_order (int)
  created_at, updated_at
  unique (category_id, slug)

product_attribute_values
  id (uuid PK)
  attribute_id (uuid FK → product_attributes, on delete cascade)
  value (text)                 ex: "M", "Rouge", "42"
  meta (jsonb)                 ex: { "hex": "#ff0000" } pour les couleurs
  sort_order (int)
  unique (attribute_id, value)

product_variants
  id (uuid PK)
  product_id (uuid FK → products, on delete cascade)
  sku (text, nullable)
  price (int, nullable)        override optionnel, sinon prix produit
  stock (int, default 0)
  options (jsonb)              { "taille": "M", "couleur": "Rouge" }
  image_url (text, nullable)
  created_at, updated_at
```

Sur `products` : nouveau champ `enabled_attributes jsonb default '[]'` — liste des attributs activés pour ce produit avec les valeurs cochées, ex :
```json
[
  { "attribute_slug": "taille", "values": ["S","M","L"] },
  { "attribute_slug": "couleur", "values": ["Rouge","Noir"] }
]
```

RLS : lecture publique sur `product_categories`, `product_attributes`, `product_attribute_values` (nécessaire pour l'affichage produit côté client). Écriture réservée aux admins. `product_variants` lisibles par tous (produits actifs), écriture admin.

Le champ texte `products.category` actuel est conservé (compatibilité). On ajoute simplement `category_id` optionnel pour lier au nouveau système sans casser les produits existants.

## 2. Server functions (`src/lib/admin.functions.ts` + nouveau `attributes.functions.ts`)

Public :
- `listCategoriesWithAttributes()` — arbre catégories → attributs → valeurs, pour peupler le formulaire.

Admin :
- `adminUpsertCategory`, `adminDeleteCategory`
- `adminUpsertAttribute`, `adminDeleteAttribute`
- `adminUpsertAttributeValue`, `adminDeleteAttributeValue`
- `adminReplaceVariants({ product_id, variants[] })` — remplace en bloc les variantes d'un produit à la sauvegarde.

## 3. Interface admin — paramètres

Nouvelle page **`/admin/attributs`** (onglet dans la sidebar admin) :
- Liste des catégories (create / rename / delete).
- Pour la catégorie sélectionnée : liste des attributs (nom, type, "affecte les variantes" toggle) et pour chaque attribut la liste des valeurs par défaut (chips éditables).

Style : mêmes cartes blanches arrondies et toggles verts que le reste de l'admin.

## 4. Formulaire produit (`ProductForm.tsx`)

Nouvelle section **"Options du produit"** insérée après la sélection de catégorie, uniquement si la catégorie a au moins un attribut configuré :

1. Pour chaque attribut de la catégorie : une carte avec un toggle vert activer/désactiver (même composant que "Stock suivi").
2. Attribut activé → chips sélectionnables des valeurs prédéfinies + champ "+ Ajouter une valeur" pour créer une valeur custom (persistée si admin coche "sauvegarder pour la catégorie", sinon locale au produit).
3. Si au moins un attribut activé a `affects_variants = true` → génération automatique d'un tableau **Variantes** (produit cartésien des valeurs cochées) avec colonnes : combinaison • SKU • Prix (override) • Stock. Le vendeur peut ajuster le stock/prix par ligne.
4. Aucun attribut configuré pour la catégorie → section masquée (comportement actuel inchangé).

## 5. Étapes d'implémentation

1. **Migration SQL** : créer les 4 tables + colonnes `products.category_id` et `products.enabled_attributes`, RLS, seeds pour Vêtements / Chaussures / Électronique.
2. **Server functions** publiques + admin (CRUD attributs, variantes).
3. **Page admin `/admin/attributs`** (catégories + attributs + valeurs).
4. **Section "Options du produit"** dans `ProductForm` — toggles + chips + valeur custom.
5. **Tableau de variantes** avec génération auto et édition stock/prix.
6. **Affichage côté acheteur** sur `products.$slug` : sélecteurs de variantes qui pilotent le stock/prix affichés et le "Ajouter au panier".

Étape 6 optionnelle — je peux m'arrêter après 5 si tu veux d'abord valider l'admin.

## Détails techniques

- Les valeurs custom saisies par le vendeur mais non sauvegardées globalement sont stockées uniquement dans `products.enabled_attributes` (pas dans `product_attribute_values`).
- Génération variantes : produit cartésien uniquement sur les attributs `affects_variants = true`. Les autres (ex: Garantie) restent des propriétés produit non-variantes.
- Suppression d'une valeur d'attribut : soft check — refuser si utilisée par une variante existante.
- Compatibilité : les produits existants sans `category_id` continuent de fonctionner ; la section Options reste masquée pour eux.

Confirme si le schéma te va et je démarre par l'étape 1 (migration).
