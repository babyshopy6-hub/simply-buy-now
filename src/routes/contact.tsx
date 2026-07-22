import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { SHOP } from "@/lib/products";
import { Phone, Mail, MapPin, Clock } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — BabiShop" },
      { name: "description", content: "Contactez BabiShop à Abidjan par téléphone ou via le formulaire." },
      { property: "og:title", content: "Contact — BabiShop" },
      { property: "og:description", content: "Nous joindre : téléphone, e-mail, adresse." },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <PageShell
      eyebrow="Nous contacter"
      title="Contact"
      subtitle="Une question ? Une commande ? Nous vous répondons rapidement."
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          {[
            { icon: Phone, title: "Téléphone", value: SHOP.phone, href: `tel:${SHOP.phoneRaw}` },
            { icon: Mail, title: "E-mail", value: "babyshopy6@gmail.com", href: "mailto:babyshopy6@gmail.com" },
            { icon: MapPin, title: "Adresse", value: "Abidjan, Côte d'Ivoire" },
            { icon: Clock, title: "Horaires", value: "Lun-Sam · 8h - 19h" },
          ].map((c) => (
            <div key={c.title} className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
              <c.icon className="mt-0.5 h-5 w-5 text-accent" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{c.title}</p>
                {c.href ? (
                  <a href={c.href} className="font-semibold text-primary hover:text-accent">{c.value}</a>
                ) : (
                  <p className="font-semibold text-primary">{c.value}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); setSent(true); }}
          className="space-y-3 rounded-lg border border-border bg-card p-6"
        >
          <h2 className="text-lg font-semibold text-primary">Écrivez-nous</h2>
          <input required placeholder="Votre nom" className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
          <input required type="tel" placeholder="Téléphone" className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
          <input type="email" placeholder="E-mail (optionnel)" className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
          <textarea required rows={5} placeholder="Votre message" className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent" />
          <button type="submit" className="w-full rounded-md bg-accent py-2.5 text-sm font-bold uppercase text-accent-foreground transition hover:brightness-110">
            Envoyer
          </button>
          {sent && <p className="text-sm text-primary">Merci ! Nous vous recontactons rapidement.</p>}
        </form>
      </div>
    </PageShell>
  );
}
