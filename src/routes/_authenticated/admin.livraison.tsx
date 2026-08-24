import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Plus, Trash2, Truck, X } from "lucide-react";
import { toast } from "sonner";
import {
  adminListDeliveryZones,
  adminUpsertDeliveryZone,
  adminDeleteDeliveryZone,
  adminAddDeliveryCity,
  adminDeleteDeliveryCity,
  type DeliveryZone,
} from "@/lib/delivery.functions";
import { formatFCFA } from "@/lib/products";

export const Route = createFileRoute("/_authenticated/admin/livraison")({
  head: () => ({ meta: [{ title: "Livraison & zones — Admin BabiShop" }, { name: "robots", content: "noindex" }] }),
  component: AdminDelivery,
});

const emptyZone = { name: "", slug: "", carrier_name: "", fee: 0, eta: "", sort_order: 0, is_active: true };

function AdminDelivery() {
  const qc = useQueryClient();
  const list = useServerFn(adminListDeliveryZones);
  const upsert = useServerFn(adminUpsertDeliveryZone);
  const del = useServerFn(adminDeleteDeliveryZone);
  const addCity = useServerFn(adminAddDeliveryCity);
  const delCity = useServerFn(adminDeleteDeliveryCity);

  const { data: zones, isLoading } = useQuery({ queryKey: ["admin", "delivery"], queryFn: () => list() });
  const [form, setForm] = useState<typeof emptyZone & { id?: string }>(emptyZone);
  const [cityInputs, setCityInputs] = useState<Record<string, string>>({});

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "delivery"] });
    void qc.invalidateQueries({ queryKey: ["delivery-zones"] });
  };

  const save = useMutation({
    mutationFn: (data: typeof emptyZone & { id?: string }) => upsert({ data }),
    onSuccess: () => {
      toast.success("Zone enregistrée");
      setForm(emptyZone);
      refresh();
    },
    onError: (e: any) => toast.error(e?.message ?? "Erreur"),
  });

  const removeZone = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => {
      toast.success("Zone supprimée");
      refresh();
    },
    onError: (e: any) => toast.error(e?.message ?? "Erreur"),
  });

  const createCity = useMutation({
    mutationFn: (v: { zone_id: string; name: string; sort_order: number }) => addCity({ data: v }),
    onSuccess: (_d, v) => {
      setCityInputs((s) => ({ ...s, [v.zone_id]: "" }));
      refresh();
    },
    onError: (e: any) => toast.error(e?.message ?? "Erreur"),
  });

  const removeCity = useMutation({
    mutationFn: (id: string) => delCity({ data: { id } }),
    onSuccess: refresh,
    onError: (e: any) => toast.error(e?.message ?? "Erreur"),
  });

  const zoneList = (zones ?? []) as DeliveryZone[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Truck className="h-6 w-6 text-accent" /> Livraison & zones
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Définissez les zones de livraison, le transporteur, les frais et les villes proposées au client.
        </p>
      </div>

      {/* Formulaire zone */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ ...form, fee: Number(form.fee) || 0, sort_order: Number(form.sort_order) || 0 });
        }}
        className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2"
      >
        <h2 className="font-semibold sm:col-span-2">{form.id ? "Modifier la zone" : "Nouvelle zone"}</h2>
        <label className="text-sm">
          Nom de la zone
          <input
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value, slug: f.id ? f.slug : slugify(e.target.value) }))}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            placeholder="Abidjan"
          />
        </label>
        <label className="text-sm">
          Identifiant (slug)
          <input
            required
            value={form.slug}
            onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            placeholder="abidjan"
          />
        </label>
        <label className="text-sm">
          Transporteur
          <input
            value={form.carrier_name}
            onChange={(e) => setForm((f) => ({ ...f, carrier_name: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            placeholder="BabiShop Express"
          />
        </label>
        <label className="text-sm">
          Frais de livraison (FCFA)
          <input
            type="number"
            min={0}
            value={form.fee}
            onChange={(e) => setForm((f) => ({ ...f, fee: Number(e.target.value) }))}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
        </label>
        <label className="text-sm">
          Délai estimé
          <input
            value={form.eta}
            onChange={(e) => setForm((f) => ({ ...f, eta: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            placeholder="24-48h"
          />
        </label>
        <label className="text-sm">
          Ordre d'affichage
          <input
            type="number"
            value={form.sort_order}
            onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
          Zone active (visible par les clients)
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {save.isPending ? "Enregistrement..." : form.id ? "Enregistrer" : "Ajouter la zone"}
          </button>
          {form.id && (
            <button type="button" onClick={() => setForm(emptyZone)} className="rounded-lg border border-border px-4 py-2 text-sm">
              Annuler
            </button>
          )}
        </div>
      </form>

      {/* Liste des zones */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement...</p>
      ) : (
        <div className="space-y-4">
          {zoneList.map((z) => (
            <div key={z.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {z.name}{" "}
                    {!z.is_active && <span className="ml-1 text-xs text-muted-foreground">(inactive)</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {z.carrier_name || "Transporteur non défini"} — {formatFCFA(z.fee)} — {z.eta || "délai non défini"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      setForm({
                        id: z.id,
                        name: z.name,
                        slug: z.slug,
                        carrier_name: z.carrier_name,
                        fee: z.fee,
                        eta: z.eta,
                        sort_order: z.sort_order,
                        is_active: z.is_active,
                      })
                    }
                    className="rounded-lg border border-border px-3 py-1.5 text-sm"
                  >
                    Modifier
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Supprimer la zone « ${z.name} » et ses villes ?`)) removeZone.mutate(z.id);
                    }}
                    className="rounded-lg border border-destructive/40 px-3 py-1.5 text-sm text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm font-medium">Villes ({z.cities.length})</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {z.cities.map((c) => (
                    <span key={c.id} className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm">
                      {c.name}
                      <button onClick={() => removeCity.mutate(c.id)} className="text-muted-foreground hover:text-destructive">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = (cityInputs[z.id] ?? "").trim();
                    if (!name) return;
                    createCity.mutate({ zone_id: z.id, name, sort_order: z.cities.length });
                  }}
                  className="mt-3 flex gap-2"
                >
                  <input
                    value={cityInputs[z.id] ?? ""}
                    onChange={(e) => setCityInputs((s) => ({ ...s, [z.id]: e.target.value }))}
                    placeholder="Ajouter une ville..."
                    className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  />
                  <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground">
                    <Plus className="h-4 w-4" /> Ajouter
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function slugify(v: string) {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
