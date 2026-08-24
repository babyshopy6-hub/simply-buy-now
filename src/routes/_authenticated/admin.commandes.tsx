import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListOrders, adminUpdateOrder, adminDeleteOrder } from "@/lib/admin.functions";
import { formatFCFA } from "@/lib/products";
import { useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/commandes")({
  component: OrdersAdmin,
});

const STATUSES = ["nouvelle", "confirmee", "expediee", "livree", "annulee"] as const;
const STATUS_LABEL: Record<string, string> = {
  nouvelle: "Nouvelle",
  confirmee: "Confirmée",
  expediee: "Expédiée",
  livree: "Livrée",
  annulee: "Annulée",
};

function OrdersAdmin() {
  const listFn = useServerFn(adminListOrders);
  const updateFn = useServerFn(adminUpdateOrder);
  const deleteFn = useServerFn(adminDeleteOrder);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["admin", "orders"], queryFn: () => listFn() });
  const update = useMutation({
    mutationFn: (v: { id: string; status?: any; admin_notes?: string }) => updateFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orders"] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orders"] }),
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");

  const filtered = filter === "all" ? data : data.filter((o: any) => o.status === filter);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Commandes</h1>

      <div className="flex flex-wrap gap-2">
        {["all", ...STATUSES].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full border px-3 py-1 text-xs ${filter === s ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card hover:border-accent"}`}
          >
            {s === "all" ? "Toutes" : STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <p className="p-6 text-muted-foreground">Chargement...</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-muted-foreground">Aucune commande.</p>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((o: any) => {
              const open = openId === o.id;
              return (
                <li key={o.id}>
                  <button
                    onClick={() => setOpenId(open ? null : o.id)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-secondary/40"
                  >
                    <div>
                      <p className="font-mono text-sm">{o.order_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {o.customer_name} • {o.customer_phone} • {new Date(o.created_at).toLocaleString("fr-FR")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded bg-secondary px-2 py-0.5 text-xs">{STATUS_LABEL[o.status]}</span>
                      <span className="font-semibold">{formatFCFA(o.total)}</span>
                      {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </div>
                  </button>
                  {open && (
                    <div className="border-t border-border bg-secondary/20 px-4 py-3">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                          <h3 className="text-xs font-bold uppercase text-muted-foreground">Client</h3>
                          <p className="text-sm">{o.customer_name}</p>
                          <p className="text-sm">📞 {o.customer_phone}</p>
                          <p className="text-sm">📍 {o.customer_address}</p>
                          {o.customer_notes && <p className="mt-1 text-xs text-muted-foreground">Notes : {o.customer_notes}</p>}
                        </div>
                        <div>
                          <h3 className="text-xs font-bold uppercase text-muted-foreground">Articles</h3>
                          <ul className="text-sm">
                            {o.order_items?.map((it: any) => (
                              <li key={it.id} className="flex justify-between">
                                <span>
                                  {it.product_name} × {it.quantity}
                                  {it.options && Object.keys(it.options).length > 0 ? (
                                    <span className="block text-xs text-accent">
                                      {Object.entries(it.options).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                                    </span>
                                  ) : null}
                                </span>
                                <span>{formatFCFA(it.unit_price * it.quantity)}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-2 text-sm">Livraison : {formatFCFA(o.shipping_fee)}</p>
                          <p className="font-semibold">Total : {formatFCFA(o.total)}</p>
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <label className="text-xs font-semibold uppercase text-muted-foreground">Statut :</label>
                        <select
                          defaultValue={o.status}
                          onChange={(e) => update.mutate({ id: o.id, status: e.target.value })}
                          className="rounded border border-input bg-background px-2 py-1 text-sm"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => {
                            if (confirm(`Supprimer définitivement la commande ${o.order_number} ?`)) {
                              remove.mutate(o.id);
                            }
                          }}
                          disabled={remove.isPending}
                          className="ml-auto inline-flex items-center gap-1 rounded border border-destructive/50 bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Supprimer
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
