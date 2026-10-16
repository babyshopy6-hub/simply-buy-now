import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/terms')({
  component: TermsPage,
})

function TermsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl font-bold mb-2">Conditions d'utilisation</h1>
          <p className="text-blue-100">BabiShop — Sacs & Parfums · Abidjan Yopougon</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="prose prose-sm max-w-none">
          <p className="text-sm text-gray-500 mb-8">
            <strong>Dernière mise à jour :</strong> {new Date().toLocaleDateString('fr-CI')}
          </p>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Acceptance des conditions</h2>
            <p>
              En accédant et en utilisant le site BabiShop (ci-après « le Site »), vous acceptez d'être lié par ces conditions d'utilisation.
              Si vous n'acceptez pas ces conditions, veuillez ne pas utiliser le Site.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">2. Descriptions des produits</h2>
            <p>
              Nous nous efforçons de fournir des descriptions de produits exactes et complètes. Cependant, nous ne garantissons pas
              que les descriptions, les prix ou les images sont sans erreur. BabiShop se réserve le droit de corriger toute erreur.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Paiement et livraison</h2>
            <ul className="list-disc list-inside space-y-2">
              <li><strong>Paiement à la livraison (COD) :</strong> Le paiement s'effectue lors de la réception du colis.</li>
              <li><strong>Moyens de paiement acceptés :</strong> Espèces, Orange Money, MTN Money, Wave.</li>
              <li><strong>Zone de livraison :</strong> Abidjan (délai 24–48h). Autres villes sur devis.</li>
              <li><strong>Frais de livraison :</strong> Offerts pour les commandes à partir de 50 000 FCFA. Autres commandes : 2 000 FCFA.</li>
              <li><strong>Délai de livraison :</strong> Les délais sont estimés. BabiShop ne peut être tenu responsable des retards dus aux transporteurs ou à la météo.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Retours et remboursements</h2>
            <ul className="list-disc list-inside space-y-2">
              <li><strong>Délai de rétractation :</strong> 14 jours après réception du produit.</li>
              <li><strong>Conditions :</strong> Le produit doit être dans son emballage d'origine, sans trace d'utilisation.</li>
              <li><strong>Procédure :</strong> Contactez-nous sur WhatsApp +225 05 54 32 13 12 avec photo du produit et de l'emballage.</li>
              <li><strong>Frais de retour :</strong> À la charge du client. Le remboursement est effectué après réception et inspection du produit.</li>
              <li><strong>Produits défectueux :</strong> Remboursement ou remplacement gratuit dans les 7 jours.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">5. Limitation de responsabilité</h2>
            <p>
              BabiShop ne peut être tenu responsable des dommages indirects, accidentels ou consécutifs résultant de l'utilisation du Site
              ou de l'achat de produits. Notre responsabilité est limitée au montant de votre commande.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Propriété intellectuelle</h2>
            <p>
              Tous les contenus du Site (textes, images, logos, vidéos) sont protégés par le droit d'auteur et appartiennent à BabiShop.
              Toute reproduction, distribution ou transmission sans notre autorisation est interdite.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Compte utilisateur</h2>
            <ul className="list-disc list-inside space-y-2">
              <li>Vous êtes responsable de la confidentialité de vos identifiants de connexion.</li>
              <li>Vous devez fournir des informations exactes et à jour lors de la création de votre compte.</li>
              <li>BabiShop se réserve le droit de suspendre ou de supprimer un compte en cas de non-respect de ces conditions.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Droit applicable et juridiction</h2>
            <p>
              Ces conditions sont régies par les lois de la Côte d'Ivoire. Tout litige sera soumis aux tribunaux compétents d'Abidjan.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Contact</h2>
            <p>
              Pour toute question sur ces conditions, contactez-nous :
            </p>
            <ul className="list-none space-y-2 mt-4">
              <li>📱 WhatsApp : <a href="https://wa.me/2250554321312" className="text-blue-600 hover:underline">+225 05 54 32 13 12</a></li>
              <li>📧 Email : contact@babishop.ci</li>
              <li>📍 Adresse : Yopougon, Abidjan, Côte d'Ivoire</li>
            </ul>
          </section>

          <hr className="my-12" />
          <p className="text-sm text-gray-500">
            BabiShop se réserve le droit de modifier ces conditions à tout moment. Les modifications seront publiées sur cette page.
          </p>
        </div>
      </div>
    </div>
  )
}
