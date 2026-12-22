import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListOrders, adminUpdateOrder, adminDeleteOrder, adminSetPaymentStatus } from "@/lib/admin.functions";
import { formatFCFA } from "@/lib/products";
import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, MessageCircle, Trash2, XCircle } from "lucide-react";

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

const PAY_METHOD: Record<string, string> = { wave: "Wave", orange: "Orange Money", mtn: "MTN MoMo", card: "Carte", livraison: "À la livraison" };
const PAY_BADGE: Record<string, { label: string; cls: string }> = {
  a_verifier: { label: "Paiement à vérifier", cls: "bg-[#F59E0B] text-white" },
  en_attente_paiement: { label: "Attend le paiement du client", cls: "bg-secondary text-muted-foreground" },
  paye: { label: "Payé ✓", cls: "bg-[#16A34A] text-white" },
  non_recu: { label: "Paiement non reçu", cls: "bg-destructive text-destructive-foreground" },
};

/** Lien WhatsApp vers le client (numéros ivoiriens à 10 chiffres → +225). */
function waLink(phone: string, text: string) {
  let d = (phone || "").replace(/\D/g, "");
  if (d.length === 10) d = "225" + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

function OrdersAdmin() {
  const listFn = useServerFn(adminListOrders);
  const updateFn = useServerFn(adminUpdateOrder);
  const deleteFn = useServerFn(adminDeleteOrder);
  const payFn = useServerFn(adminSetPaymentStatus);
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["admin", "orders"], queryFn: () => listFn(), refetchInterval: 60_000 });
  const update = useMutation({
    mutationFn: (v: { id: string; status?: any; admin_notes?: string }) => updateFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orders"] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orders"] }),
  });
  const setPay = useMutation({
    mutationFn: (v: { id: string; payment_status: "paye" | "non_recu" | "a_verifier" }) => payFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orders"] }),
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");

  const toCheck = data.filter((o: any) => o.payment_status === "a_verifier");
  const filtered =
    filter === "all" ? data : filter === "pay_check" ? toCheck : data.filter((o: any) => o.status === filter);
  const site = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Commandes</h1>

      {toCheck.length > 0 && (
        <button
          onClick={() => setFilter("pay_check")}
          className="flex w-full items-center justify-between rounded-xl border-2 border-[#F59E0B] bg-[#F59E0B]/10 px-4 py-3 text-left"
        >
          <span>
            <span className="block font-bold text-[#B45309]">{toCheck.length} paiement(s) à vérifier</span>
            <span className="block text-xs text-muted-foreground">
              Ouvrez votre appli Wave / Orange Money, retrouvez chaque référence et le montant, puis cliquez « Paiement reçu » ou « Non reçu ».
            </span>
          </span>
          <span className="rounded-full bg-[#F59E0B] px-3 py-1 text-xs font-bold text-white">Voir</span>
        </button>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFilter("pay_check")}
          className={`rounded-full border px-3 py-1 text-xs ${filter === "pay_check" ? "border-[#F59E0B] bg-[#F59E0B] text-white" : "border-border bg-card hover:border-[#F59E0B]"}`}
        >
          Paiements à vérifier ({toCheck.length})
        </button>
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
                      {PAY_BADGE[o.payment_status] && (
                        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${PAY_BADGE[o.payment_status].cls}`}>
                          {PAY_METHOD[o.payment_method] ?? ""} · {PAY_BADGE[o.payment_status].label}
                        </span>
                      )}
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
                          <ul className="space-y-2 text-sm">
                            {o.order_items?.map((it: any) => (
                              <li key={it.id} className="flex items-start gap-3">
                                {/* Photo du produit enregistrée au moment de la commande : on voit l'article exact. */}
                                {it.image_url ? (
                                  <a href={it.image_url} target="_blank" rel="noopener noreferrer" title="Agrandir la photo" className="shrink-0">
                                    <img
                                      src={it.image_url}
                                      alt={it.product_name}
                                      loading="lazy"
                                      className="h-16 w-16 rounded-md border border-border object-cover"
                                    />
                                  </a>
                                ) : (
                                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-dashed border-border text-[10px] text-muted-foreground">
                                    sans photo
                                  </div>
                                )}
                                <span className="min-w-0 flex-1">
                                  <span className="font-medium">{it.product_name}</span> × {it.quantity}
                                  {it.product_slug ? (
                                    <a
                                      href={`/products/${it.product_slug}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block text-xs text-muted-foreground underline-offset-2 hover:underline"
                                    >
                                      Réf. {it.product_slug} ↗
                                    </a>
                                  ) : null}
                                  {it.options && Object.keys(it.options).length > 0 ? (
                                    <span className="block text-xs text-accent">
                                      {Object.entries(it.options).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                                    </span>
                                  ) : null}
                                </span>
                                <span className="shrink-0">{formatFCFA(it.unit_price * it.quantity)}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-2 text-sm">Livraison : {formatFCFA(o.shipping_fee)}</p>
                          <p className="font-semibold">Total : {formatFCFA(o.total)}</p>
                        </div>
                      </div>
                      {o.payment_method && o.payment_method !== "livraison" && (
                        <div className="mt-4 rounded-lg border border-border bg-card p-3">
                          <h3 className="text-xs font-bold uppercase text-muted-foreground">Paiement en ligne</h3>
                          <div className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                            <p>Moyen : <b>{PAY_METHOD[o.payment_method]}</b></p>
                            <p>Montant attendu : <b>{formatFCFA(o.total)}</b></p>
                            <p>Référence : <b className="font-mono">{o.payment_txn_id || "— pas encore envoyée"}</b></p>
                            <p>Numéro qui a payé : <b>{o.payment_payer_phone || "—"}</b></p>
                            {o.payment_submitted_at && <p>Envoyée le : {new Date(o.payment_submitted_at).toLocaleString("fr-FR")}</p>}
                            {o.payment_verified_at && <p>Vérifié le : {new Date(o.payment_verified_at).toLocaleString("fr-FR")}</p>}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {["a_verifier", "en_attente_paiement", "non_recu"].includes(o.payment_status) && (
                              <button
                                onClick={() => {
                                  // Sans référence sur le site (reçu envoyé par WhatsApp) : on demande confirmation.
                                  if (!o.payment_txn_id && !confirm(`Marquer la commande ${o.order_number} comme payée (${formatFCFA(o.total)}) ? Vérifiez d'abord le paiement dans votre appli.`)) return;
                                  setPay.mutate({ id: o.id, payment_status: "paye" });
                                }}
                                disabled={setPay.isPending}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-4 w-4" /> {o.payment_txn_id ? "Paiement reçu" : "Paiement reçu (reçu WhatsApp)"}
                              </button>
                            )}
                            {["a_verifier", "en_attente_paiement"].includes(o.payment_status) && (
                              <>
                                <button
                                  onClick={() => setPay.mutate({ id: o.id, payment_status: "non_recu" })}
                                  disabled={setPay.isPending}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-4 py-2 text-xs font-bold text-destructive-foreground disabled:opacity-50"
                                >
                                  <XCircle className="h-4 w-4" /> Non reçu
                                </button>
                              </>
                            )}
                            {(o.payment_status === "paye" || o.payment_status === "non_recu") && (
                              <button
                                onClick={() => setPay.mutate({ id: o.id, payment_status: "a_verifier" })}
                                disabled={setPay.isPending || !o.payment_txn_id}
                                className="rounded-full border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50"
                              >
                                Remettre « à vérifier »
                              </button>
                            )}
                            <a
                              href={waLink(
                                o.customer_phone,
                                o.payment_status === "paye"
                                  ? `Bonjour ${o.customer_name}, votre paiement de ${formatFCFA(o.total)} pour la commande ${o.order_number} est bien reçu. Votre commande est en préparation pour la livraison. Merci pour votre confiance ! — BabiShop`
                                  : `Bonjour ${o.customer_name}, nous n'avons pas retrouvé votre paiement de ${formatFCFA(o.total)} pour la commande ${o.order_number}. Merci de finaliser votre paiement ou de vérifier la référence ici : ${site}/order-confirmation?n=${o.order_number} — ensuite nous préparons votre livraison. — BabiShop`,
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-xs font-bold text-white"
                            >
                              <MessageCircle className="h-4 w-4" /> {o.payment_status === "paye" ? "Confirmer au client" : "Relancer le client"}
                            </a>
                          </div>
                        </div>
                      )}
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <label className="text-xs font-semibold uppercase text-muted-foreground">Statut :</label>
                        <select
                          key={o.status}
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
