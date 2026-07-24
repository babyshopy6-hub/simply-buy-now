# À faire avant la mise en ligne — BabiShop

Ces éléments dépendent du dashboard Supabase / Google Cloud et ne peuvent PAS
être activés depuis le code. Cochez-les au fur et à mesure.

## 1. Google OAuth (Authentication > Sign In / Providers > Google)

Tant que ce n'est pas activé, le bouton « Continuer avec Google » affiche un
message clair à l'utilisateur (« Connexion Google indisponible pour le
moment. »).

Étapes :

1. **Google Cloud Console** → https://console.cloud.google.com/apis/credentials
   - Créer un projet si nécessaire.
   - `Créer des identifiants` → `ID client OAuth` → type **Application Web**.
   - **Origines JavaScript autorisées** :
     - `http://localhost:8080`
     - `https://clear-cart-place.lovable.app` (URL publiée)
     - Votre domaine personnalisé une fois branché.
   - **URI de redirection autorisée** (unique, à copier exactement) :
     `https://fzrohgabjmvsmtggyxat.supabase.co/auth/v1/callback`
   - Copier le **Client ID** et le **Client Secret**.

2. **Supabase Dashboard** → Authentication > Providers > Google
   - Activer le provider.
   - Coller Client ID + Client Secret.
   - Enregistrer.

3. **Supabase Dashboard** → Authentication > URL Configuration
   - `Site URL` : `https://clear-cart-place.lovable.app`
   - `Redirect URLs` (ajouter) : `http://localhost:8080/**`,
     `https://clear-cart-place.lovable.app/**`.

## 2. Leaked Password Protection

Disponible sur tous les plans Supabase (inclus dans le plan Free actuel).

Où l'activer : Supabase Dashboard → **Authentication > Policies** → section
**Password Security** → cocher **Prevent use of leaked passwords** →
Enregistrer.

## 3. Contenu réel de la boutique

- Le back-office `/admin/parametres` est prêt : tous les champs (nom,
  tagline, téléphone, email, adresse, logos, textes de hero, réseaux
  sociaux, frais de livraison) sont **vides par défaut**. Aucune fausse
  donnée n'est visible en production tant que vous ne les remplissez pas.
- Les 6 produits de démonstration ont été **désactivés** (invisibles côté
  boutique). Ajoutez les vrais produits via `/admin/produits/nouveau`.
