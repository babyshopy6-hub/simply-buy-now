## Note importante sur tes réponses

Tu as coché **Produits CRUD + Contenu du site** mais aussi *"admin uniquement pour les commandes"*. Ces deux réponses se contredisent : sans migrer les produits en base, l'admin ne peut PAS les modifier (ils resteront figés dans le code).

Je propose donc de **migrer les produits, promos, bannière et infos contact en base Supabase**. C'est indispensable pour que l'admin serve vraiment à quelque chose. Si tu préfères vraiment garder les produits en dur, dis-le moi et je réduis le plan aux commandes seules.

## Ce que je vais construire

### 1. Base de données (Supabase)
- `products` : nom, slug, description, prix, ancien prix, catégorie, images[], stock, is_new, is_featured
- `orders` + `order_items` : n° commande, client (nom, tel, adresse), items, total, statut (nouvelle / confirmée / expédiée / livrée / annulée), notes
- `site_settings` (clé/valeur) : hero titre/sous-titre/image, téléphone, email, adresse
- `user_roles` + enum `app_role` (`admin`, `user`) + fonction `has_role()` sécurisée
- Bucket Storage `products` (public) pour les images produits
- RLS : lecture publique produits/settings ; commandes = insert public + lecture/écriture admin uniquement ; user_roles = admin only

### 2. Authentification
- Page `/auth` : email + mot de passe (signup + login Supabase)
- Après signup, tu me dis quel email tu veux comme admin, je te passe le rôle en base
- Header : quand connecté admin, un bouton "Admin" apparaît

### 3. Espace admin `/admin/*` (protégé)
- `/admin` : dashboard (nb commandes du jour, CA, dernières commandes)
- `/admin/produits` : liste + créer / éditer / supprimer, upload images
- `/admin/commandes` : liste filtrable par statut, détail, changer statut, appel/WhatsApp client
- `/admin/clients` : liste des comptes inscrits + leurs commandes
- `/admin/contenu` : édition hero, téléphone, email, adresse

### 4. Refonte côté boutique
- Homepage, /promos, /nouveautes, /products/$slug, page produit, panier : lisent depuis Supabase (loader + TanStack Query)
- Checkout : insère vraiment la commande en base (au lieu du localStorage actuel)
- `SHOP.phone` / `SHOP.email` : lus depuis `site_settings`

## Détails techniques

- Server functions `createServerFn` avec `requireSupabaseAuth` + `has_role(admin)` pour toutes les mutations admin
- Server functions publiques (clé publishable, no session) pour la lecture produits/settings côté SSR
- Route protégée : `src/routes/_authenticated/admin.*` avec vérif rôle admin dans un `beforeLoad`
- Upload images : Storage bucket public `products`, chemin `products/{slug}/{uuid}.jpg`
- Layout admin : sidebar shadcn (Dashboard, Produits, Commandes, Clients, Contenu) + bouton retour boutique

## Livraison

Je vais procéder en 3 étapes commit-ables :
1. Migration DB + auth + rôle admin
2. Layout admin + Produits (CRUD complet avec images)
3. Commandes + Clients + Contenu + branchement boutique sur la base

**Confirme-moi :**
- On migre bien les produits en base (recommandé) — ou tu veux vraiment garder les produits en dur et n'avoir qu'un admin de commandes ?
- Quel email veux-tu utiliser comme compte admin ?