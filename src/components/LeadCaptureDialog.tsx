import { useState } from "react";
import type { Lead } from "@/lib/lead";

export function LeadCaptureDialog({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (lead: Lead) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) {
      setError("Merci d'indiquer votre nom complet.");
      return;
    }
    const p = phone.replace(/\s+/g, "");
    if (p.replace(/[^\d]/g, "").length < 8) {
      setError("Merci d'indiquer un numéro de téléphone valide.");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Adresse email invalide.");
      return;
    }
    onSubmit({
      name: n.slice(0, 120),
      phone: p.slice(0, 40),
      email: email.trim().slice(0, 160) || null,
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
        <h2 className="text-lg font-bold text-foreground">Vos coordonnées</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Indiquez votre nom et votre numéro WhatsApp pour que nous puissions garder votre panier et confirmer votre
          commande.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              Nom complet <span className="text-destructive">*</span>
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              placeholder="Votre nom complet"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              WhatsApp / Téléphone <span className="text-destructive">*</span>
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              inputMode="tel"
              maxLength={40}
              placeholder="+225 07 00 00 00 00"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">Email (facultatif)</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              maxLength={160}
              placeholder="vous@email.com"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Continuer
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold"
            >
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
