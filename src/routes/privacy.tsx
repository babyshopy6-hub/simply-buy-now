import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/privacy')({
  component: PrivacyPage,
})

function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero */}
      <div className="bg-gradient-to-r from-green-600 to-green-700 text-white py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl font-bold mb-2">Politique de confidentialité</h1>
          <p className="text-green-100">BabiShop — Sacs & Parfums · Abidjan Yopougon</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="prose prose-sm max-w-none">
          <p className="text-sm text-gray-500 mb-8">
            <strong>Dernière mise à jour :</strong> {new Date().toLocaleDateString('fr-CI')}
          </p>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Collecte de données</h2>
            <p>
              BabiShop collecte les informations suivantes pour traiter vos commandes et améliorer votre expérience :
            </p>
            <ul className="list-disc list-inside space-y-2 mt-4">
              <li><strong>Informations personnelles :</strong> Nom, prénom, numéro de téléphone, email, adresse de livraison.</li>
              <li><strong>Informations de paiement :</strong> Numéro de transaction, montant payé, moyen de paiement (COD, Orange Money, MTN, Wave).</li>
              <li><strong>Données de navigation :</strong> Adresse IP, navigateur, pages visitées, cookies (via analytics).</li>
              <li><strong>Préférences :</strong> Historique de commandes, produits consultés, avis et évaluations.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">2. Utilisation des données</h2>
            <p>Vos données sont utilisées exclusivement pour :</p>
            <ul className="list-disc list-inside space-y-2 mt-4">
              <li>Traiter et livrer votre commande.</li>
              <li>Envoyer des confirmations de commande et des mises à jour de livraison (SMS/WhatsApp).</li>
              <li>Gérer les retours et remboursements.</li>
              <li>Améliorer la qualité de nos services.</li>
              <li>Vous envoyer des offres promotionnelles (si vous y consentez).</li>
              <li>Respecter les obligations légales en Côte d'Ivoire.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Partage de données</h2>
            <p>
              Vos données ne sont partagées qu'avec :
            </p>
            <ul className="list-disc list-inside space-y-2 mt-4">
              <li><strong>Transporteurs :</strong> Pour la livraison (nom, téléphone, adresse).</li>
              <li><strong>Prestataires de paiement :</strong> Orange Money, MTN Money, Wave (montant, transaction ID).</li>
              <li><strong>Supabase :</strong> Base de données sécurisée hébergée dans l'UE.</li>
              <li><strong>Autorités légales :</strong> Si requis par la loi en Côte d'Ivoire.</li>
            </ul>
            <p className="mt-4">
              <strong>Nous ne vendons jamais vos données à des tiers commerciaux.</strong>
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Sécurité des données</h2>
            <ul className="list-disc list-inside space-y-2">
              <li>Chiffrage SSL/TLS sur tout le site (HTTPS).</li>
              <li>Base de données Supabase avec authentification multifacteur.</li>
              <li>Politique d'accès restrictive : seuls les admins autorisés peuvent voir les données sensibles.</li>
              <li>Pas de stockage de numéro de carte bancaire (paiement à la livraison uniquement).</li>
              <li>Audits de sécurité réguliers et corrections de vulnérabilités.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">5. Cookies et technologies de suivi</h2>
            <p>
              Le Site utilise des cookies pour :
            </p>
            <ul className="list-disc list-inside space-y-2 mt-4">
              <li><strong>Cookies essentiels :</strong> Maintenir votre session, panier, préférences de langue.</li>
              <li><strong>Cookies analytiques :</strong> Analyser l'utilisation du Site via Google Analytics (données anonymisées).</li>
              <li><strong>Cookies marketing :</strong> Mesurer l'efficacité des campagnes publicitaires (optionnel).</li>
            </ul>
            <p className="mt-4">
              Vous pouvez désactiver les cookies via les paramètres de votre navigateur. Cependant, certaines fonctionnalités du Site
              risquent de ne pas fonctionner correctement.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Vos droits</h2>
            <p>Vous avez le droit de :</p>
            <ul className="list-disc list-inside space-y-2 mt-4">
              <li><strong>Accéder à vos données :</strong> Demandez une copie via WhatsApp ou email.</li>
              <li><strong>Rectifier vos données :</strong> Mettre à jour vos informations personnelles dans votre compte.</li>
              <li><strong>Demander la suppression :</strong> Vos données seront supprimées dans les 30 jours (sauf obligations légales).</li>
              <li><strong>Vous désabonner :</strong> Des emails et SMS promotionnels à tout moment.</li>
              <li><strong>Porter plainte :</strong> Auprès de l'autorité compétente en Côte d'Ivoire si vos droits sont violés.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Durée de conservation</h2>
            <p>
              Vos données sont conservées aussi longtemps que nécessaire pour :
            </p>
            <ul className="list-disc list-inside space-y-2 mt-4">
              <li>Gérer votre compte et vos commandes (durée du compte).</li>
              <li>Respecter les obligations comptables et fiscales (7 ans minimum en Côte d'Ivoire).</li>
              <li>Traiter les litiges (2 ans après résolution).</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Tiers et services externes</h2>
            <ul className="list-disc list-inside space-y-2">
              <li><strong>Supabase :</strong> Hébergement sécurisé en Europe (RGPD compliant).</li>
              <li><strong>Vercel :</strong> Serveur d'application (USA, RGPD standard contracts).</li>
              <li><strong>Google Analytics :</strong> Analyse des visites (données anonymisées).</li>
              <li><strong>Prestataires de paiement :</strong> Leurs propres politiques de confidentialité s'appliquent.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Modifications de la politique</h2>
            <p>
              BabiShop peut modifier cette politique à tout moment. Les changements importants seront notifiés par email.
              Votre utilisation continue du Site après modification signifie votre acceptation de la nouvelle politique.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">10. Contact et demandes</h2>
            <p>
              Pour toute question, demande d'accès ou plainte concernant vos données :
            </p>
            <ul className="list-none space-y-2 mt-4">
              <li>📱 WhatsApp : <a href="https://wa.me/2250554321312" className="text-green-600 hover:underline">+225 05 54 32 13 12</a></li>
              <li>📧 Email : privacy@babishop.ci</li>
              <li>📍 Adresse : Yopougon, Abidjan, Côte d'Ivoire</li>
            </ul>
            <p className="mt-4 text-sm">
              <strong>Délai de réponse :</strong> 10 jours ouvrables.
            </p>
          </section>

          <hr className="my-12" />
          <p className="text-sm text-gray-500">
            BabiShop s'engage à protéger votre vie privée. En cas de violation de données, nous notifierons les utilisateurs affectés
            selon les obligations légales en Côte d'Ivoire.
          </p>
        </div>
      </div>
    </div>
  )
}
