import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListSettings, adminUpdateSetting } from "@/lib/admin.functions";
import { useState, type FormEvent } from "react";

export const Route = createFileRoute("/_authenticated/admin/parametres")({
  component: SettingsAdmin,
});

const LABELS: Record<string, string> = {
  shop_name: "Nom de la boutique",
  shop_tagline: "Slogan",
  shop_phone: "Téléphone (affiché)",
  shop_phone_raw: "Téléphone (lien tel:)",
  shop_email: "E-mail",
  shop_address: "Adresse",
  shipping_fee: "Frais de livraison (FCFA)",
  hero_title: "Titre de la bannière",
  hero_subtitle: "Sous-titre de la bannière",
  hero_badge: "Badge de la bannière",
};

function SettingsAdmin() {
  const listFn = useServerFn(adminListSettings);
  const updateFn = useServerFn(adminUpdateSetting);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["admin", "settings"], queryFn: () => listFn() });
  const [saved, setSaved] = useState<string | null>(null);

  const update = useMutation({
    mutationFn: (v: { key: string; value: string }) => updateFn({ data: v }),
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: ["admin", "settings"] });
      qc.invalidateQueries({ queryKey: ["site", "settings"] });
      setSaved(v.key);
      setTimeout(() => setSaved(null), 1500);
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>, key: string) {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get("value") ?? "");
    update.mutate({ key, value: v });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Paramètres du site</h1>
      <p className="text-sm text-muted-foreground">
        Modifiez ici les informations affichées sur la boutique (contact, bannière, livraison).
      </p>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {isLoading && <p className="text-muted-foreground">Chargement...</p>}
        {data.map((row: any) => (
          <form key={row.key} onSubmit={(e) => onSubmit(e, row.key)} className="rounded-xl border border-border bg-card p-4">
            <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {LABELS[row.key] ?? row.key}
            </label>
            <div className="mt-1 flex gap-2">
              <input
                name="value"
                defaultValue={typeof row.value === "string" ? row.value : JSON.stringify(row.value)}
                className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-accent"
              />
              <button className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
                OK
              </button>
            </div>
            {saved === row.key && <p className="mt-1 text-xs text-primary">Enregistré ✓</p>}
          </form>
        ))}
      </div>
    </div>
  );
}
