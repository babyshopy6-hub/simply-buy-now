# Adapter la maquette DevSecGroup à BabiShop

## Objectif
Transformer l’identité visuelle de la maquette sombre en une boutique BabiShop claire à parcourir, tout en conservant le catalogue, le panier, la commande directe, la livraison et le suivi Meta existants.

## Changements prévus

### 1. Identité visuelle commune
- Reprendre la structure sombre de la maquette : fond profond, surfaces légèrement contrastées, bordures fines et accent vert lumineux.
- Conserver BabiShop, ses informations, son logo et ses contenus commerciaux.
- Adapter la navigation latérale de la maquette à la boutique : accueil, catalogue, promotions, nouveautés, livraison, contact, compte et panier.
- Prévoir une navigation mobile compacte et accessible, sans reproduire une interface de messagerie inadaptée à l’achat.

### 2. Page d’accueil
- Remanier la bannière et la zone catalogue selon la hiérarchie visuelle de la maquette.
- Transformer les catégories en panneau de navigation clair et les produits en grille sombre, lisible et directe.
- Garder les filtres, promotions, pagination, ajout au panier, prix et stocks fonctionnels.
- Soigner les états de chargement et l’affichage sur téléphone.

### 3. Pages produit
- Recomposer la fiche en deux zones : galerie visuelle et panneau d’achat structuré.
- Harmoniser galerie, miniatures, prix, promotion, attributs, packs, livraison et formulaire avec la nouvelle identité.
- Conserver toutes les validations, villes, transporteurs, frais, commandes directes et événements Meta.
- Donner la priorité au bouton de commande et au total à payer sur mobile.

### 4. Vérifications
- Vérifier l’accueil et une fiche produit sur ordinateur et téléphone.
- Contrôler l’absence de chevauchements, les interactions principales et les erreurs d’affichage.
- Vérifier les métadonnées de partage des pages concernées et l’état final du site.

## Détails techniques
- Les couleurs seront centralisées dans les styles globaux et réutilisées par les pages existantes.
- Les composants communs seront réorganisés sans changer les appels de commande ni la structure des données.
- Les pages secondaires garderont automatiquement la même navigation et le même pied de page.
