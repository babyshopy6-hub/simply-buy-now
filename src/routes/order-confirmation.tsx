import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { SiteFooter } from "@/components/SiteHeader";
import { SHOP, formatFCFA } from "@/lib/products";
import wordmark from "@/assets/babishop-wordmark.png";
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, ExternalLink, MessageCircle, Phone, RefreshCw, ShieldCheck } from "lucide-react";
import { chooseOrderPayment, getOrderPayment, submitOrderPayment, type OrderPayment } from "@/lib/payment.functions";
import { recallPhone, rememberOrder } from "@/lib/order-memory";
import { useSiteSettings } from "@/lib/settings-context";
import { metaPixel } from "@/lib/meta-pixel";

const searchSchema = z.object({ n: z.string().optional() });

type Order = {
  orderNumber: string;
  name: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
  items: { name: string; qty: number; price: number }[];
  total: number;
};

const METHOD_LABEL: Record<string, string> = {
  wave: "Wave",
  orange: "Orange Money",
  mtn: "MTN MoMo",
  card: "Carte bancaire",
  livraison: "À la livraison",
};

/** Où le client trouve la référence de son paiement. */
const TXN_HELP: Record<string, string> = {
  wave: "Dans l'appli Wave : Historique → votre paiement → « ID de transaction » (commence souvent par T_).",
  orange: "Dans le SMS de confirmation Orange Money : la référence « Trans ID ».",
  mtn: "Dans le SMS de confirmation MTN MoMo : l'« ID de transaction ».",
  card: "Sur le reçu de paiement : la référence de la transaction.",
};

export const Route = createFileRoute("/order-confirmation")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Votre commande — BabiShop" },
      { name: "description", content: "Suivi de votre commande et de votre paiement." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ConfirmationPage,
});

function ConfirmationPage() {
  const { n } = Route.useSearch();
  const [order, setOrder] = useState<Order | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let last: Order | null = null;
    try {
      const raw = sessionStorage.getItem("babishop_last_order");
      if (raw) last = JSON.parse(raw);
    } catch {}
    if (last && (!n || last.orderNumber === n)) setOrder(last);
    const p = (n && recallPhone(n)) || (last && (!n || last.orderNumber === n) ? last.phone : null);
    if (p) setPhone(p);
    setChecked(true);
  }, [n]);

  const orderNumber = n || order?.orderNumber || "";
  const getFn = useServerFn(getOrderPayment);
  const { data: pay, refetch, isFetching } = useQuery({
    queryKey: ["order-payment", orderNumber, phone],
    queryFn: () => getFn({ data: { order_number: orderNumber, phone: phone! } }),
    enabled: !!orderNumber && !!phone,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const online = !!pay && pay.payment_method !== "livraison" && pay.payment_status !== "a_la_livraison";
  const total = pay?.total ?? order?.total ?? 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 py-6 text-center">
          <img src={wordmark} alt="BabiShop" className="h-10 w-auto brightness-0 invert" />
          <a href={`tel:${SHOP.phoneRaw}`} className="inline-flex items-center gap-2 text-sm font-medium hover:text-accent">
            <Phone className="h-4 w-4" /> {SHOP.phone}
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-accent" />
          <h1 className="mt-4 text-3xl font-bold">Commande enregistrée !</h1>
          <p className="mt-2 text-muted-foreground">
            {online
              ? "Il ne reste qu'à payer et à nous envoyer la référence de votre paiement."
              : "Merci pour votre confiance. Nous vous appelons pour confirmer la livraison."}
          </p>
          <p className="mt-4 inline-block rounded-lg bg-secondary px-4 py-2 font-mono text-lg font-bold text-primary">
            N° {orderNumber || "—"}
          </p>
        </div>

        {checked && orderNumber && !phone && <PhoneGate onPhone={(p) => { rememberOrder(orderNumber, p); setPhone(p); }} />}

        {online && pay && phone && (
          <PaymentPanel pay={pay} phone={phone} onChanged={() => refetch()} refreshing={isFetching} />
        )}

        {order && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Livraison</h2>
              <p className="mt-2 text-sm">{order.name}</p>
              <p className="text-sm text-muted-foreground">{order.address}{order.city ? `, ${order.city}` : ""}</p>
              <p className="mt-1 text-sm">{order.phone}</p>
              {order.notes && <p className="mt-2 text-xs italic text-muted-foreground">« {order.notes} »</p>}
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Paiement</h2>
              <p className="mt-2 text-sm">{online ? METHOD_LABEL[pay!.payment_method] : "À la livraison"}</p>
              <p className="mt-1 text-sm text-muted-foreground">{online ? "Montant à payer :" : "Montant à régler au livreur :"}</p>
              <p className="mt-1 text-2xl font-bold text-primary">{formatFCFA(total)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 sm:col-span-2">
              <h2 className="font-semibold">Récapitulatif</h2>
              <div className="mt-3 space-y-1 text-sm">
                {order.items.map((it, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{it.name} × {it.qty}</span>
                    <span className="font-medium">{formatFCFA(it.price * it.qty)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 rounded-2xl border-2 border-accent bg-accent/10 p-5 text-center">
          <p className="text-sm">Une question sur votre commande ?</p>
          <a href={`tel:${SHOP.phoneRaw}`} className="mt-2 inline-flex items-center gap-2 text-lg font-bold text-primary hover:text-accent">
            <Phone className="h-5 w-5" /> {SHOP.phone}
          </a>
        </div>

        <div className="mt-8 text-center">
          <Link to="/" className="inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">
            Retour à la boutique
          </Link>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}

/** Le client revient d'un autre appareil : son téléphone prouve que la commande est la sienne. */
function PhoneGate({ onPhone }: { onPhone: (p: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (v.replace(/\D/g, "").length >= 8) onPhone(v.trim());
      }}
      className="mt-6 rounded-2xl border border-border bg-card p-5"
    >
      <p className="text-sm font-semibold">Suivre le paiement de cette commande</p>
      <p className="mt-1 text-xs text-muted-foreground">Entrez le numéro de téléphone utilisé pour la commande.</p>
      <div className="mt-3 flex gap-2">
        <input
          value={v}
          onChange={(e) => setV(e.target.value)}
          type="tel"
          required
          placeholder="07 00 00 00 00"
          className="flex-1 rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
        />
        <button className="rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">Voir</button>
      </div>
    </form>
  );
}

const STEPS = ["Commande", "Paiement", "Vérification"];

/** Paquets Android des applications qui savent ouvrir leurs liens de paiement. */
const APP_PACKAGES: Record<string, string> = { "pay.wave.com": "com.wave.personal" };

/**
 * Sur Android, transforme le lien de paiement en lien « intent » qui ouvre directement l'application
 * (le client n'a plus qu'à valider le montant). Si l'appli n'est pas installée, le téléphone ouvre le lien normal.
 * Sur iPhone et ordinateur, le lien reste tel quel (l'iPhone ouvre l'appli Wave tout seul).
 */
function openInApp(link: string): string {
  if (typeof navigator === "undefined" || !/Android/i.test(navigator.userAgent)) return link;
  try {
    const u = new URL(link);
    const pkg = APP_PACKAGES[u.hostname];
    if (!pkg || u.protocol !== "https:") return link;
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=${pkg};S.browser_fallback_url=${encodeURIComponent(link)};end`;
  } catch {
    return link;
  }
}

function PaymentPanel({ pay, phone, onChanged, refreshing }: { pay: OrderPayment; phone: string; onChanged: () => void; refreshing: boolean }) {
  const settings = useSiteSettings();
  const submitFn = useServerFn(submitOrderPayment);
  const chooseFn = useServerFn(chooseOrderPayment);
  const qc = useQueryClient();
  const [txn, setTxn] = useState("");
  const [payer, setPayer] = useState(phone);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [number, setNumber] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const method = pay.payment_method;
  const status = pay.payment_status;
  const label = METHOD_LABEL[method];
  const kind = (settings as unknown as Record<string, string>)[`pay_${method}`];
  const step = status === "paye" ? 3 : status === "a_verifier" ? 2 : 1;
  // Plan B : le client envoie la capture de son reçu à la boutique sur WhatsApp.
  // Le lien de sa commande est dans le message, il le retrouve donc aussi dans WhatsApp.
  const shopWa = (settings.shop_whatsapp || SHOP.whatsapp).replace(/\D/g, "");
  const pageUrl = typeof window !== "undefined" ? `${window.location.origin}/order-confirmation?n=${pay.order_number}` : "";
  const waReceipt = `https://wa.me/${shopWa}?text=${encodeURIComponent(
    `Bonjour BabiShop, j'ai payé ${formatFCFA(pay.total)} par ${label} pour la commande ${pay.order_number}. Voici la capture de mon reçu :\n\n(Suivi de ma commande : ${pageUrl})`,
  )}`;

  // Lien direct vers l'application : sans lui, le bouton passe par /api/public/pay (redirection),
  // et sur Android la page Wave renvoie alors vers le Play Store au lieu d'ouvrir l'appli déjà installée.
  const [payHref, setPayHref] = useState<string | null>(null);
  useEffect(() => {
    if (status === "paye" || status === "a_verifier") return;
    if (kind === "number" ? number : kind === "link" ? payHref : true) return;
    fetch(`/api/public/pay?m=${method}&f=json`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { number?: string; link?: string }) => {
        if (j.number) setNumber(j.number);
        if (j.link) setPayHref(openInApp(j.link));
      })
      .catch(() => {});
  }, [kind, method, number, payHref, status]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      await submitFn({ data: { order_number: pay.order_number, phone, txn_id: txn.trim(), payer_phone: payer.trim() } });
      metaPixel.custom("PreuvePaiement", { payment_method: method, value: pay.total, order_id: pay.order_number, via: "reference" });
      await qc.invalidateQueries({ queryKey: ["order-payment"] });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible, réessayez.");
    } finally {
      setSending(false);
    }
  };

  const switchToDelivery = async () => {
    if (!confirm("Payer plutôt à la livraison ? Vous réglerez le livreur à la réception.")) return;
    metaPixel.custom("ChoixPaiement", { payment_method: "livraison", value: pay.total, order_id: pay.order_number, depuis: method });
    try {
      await chooseFn({ data: { order_number: pay.order_number, phone, method: "livraison" } });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Changement impossible.");
    }
  };

  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v.replace(/\s+/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
      {/* Étapes */}
      <ol className="grid grid-cols-3 border-b border-border bg-secondary/40 text-center text-[11px] font-bold sm:text-xs">
        {STEPS.map((s, i) => {
          const done = i < step || (i === 2 && status === "paye");
          const current = i === step && status !== "paye";
          return (
            <li key={s} className={`flex items-center justify-center gap-1.5 px-2 py-3 ${done ? "text-[#16A34A]" : current ? "text-primary" : "text-muted-foreground"}`}>
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white ${done ? "bg-[#16A34A]" : current ? "bg-primary" : "bg-muted-foreground/40"}`}>
                {done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              {s}
            </li>
          );
        })}
      </ol>

      <div className="p-5 sm:p-6">
        {status === "paye" && (
          <div className="rounded-xl bg-[#16A34A]/10 p-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#16A34A]" />
            <p className="mt-2 text-lg font-extrabold text-[#16A34A]">Paiement confirmé</p>
            <p className="mt-1 text-sm text-foreground/80">
              Nous avons bien reçu {formatFCFA(pay.total)} par {label}. Votre commande est en préparation pour la livraison.
            </p>
          </div>
        )}

        {status === "a_verifier" && (
          <div className="rounded-xl bg-[#F59E0B]/10 p-4">
            <p className="flex items-center gap-2 text-base font-extrabold text-[#B45309]">
              <Clock className="h-5 w-5" /> Paiement envoyé — en attente de confirmation
            </p>
            <p className="mt-2 text-sm leading-relaxed text-foreground/80">
              Merci ! Nous avons bien reçu votre référence <b className="font-mono">{pay.payment_txn_id}</b>. Nous vérifions chaque
              paiement et vous confirmons par appel ou WhatsApp, au plus tard le lendemain avant midi. Votre commande est réservée.
            </p>
            <button
              type="button"
              onClick={onChanged}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-bold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Actualiser le statut
            </button>
          </div>
        )}

        {(status === "en_attente_paiement" || status === "non_recu") && (
          <>
            {status === "non_recu" && (
              <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
                <p className="flex items-center gap-2 font-bold text-destructive">
                  <AlertTriangle className="h-4 w-4" /> Paiement non retrouvé
                </p>
                <p className="mt-1 text-foreground/80">
                  Nous n'avons pas trouvé votre paiement. Finalisez le paiement ou vérifiez la référence, puis renvoyez-la ci-dessous.
                </p>
              </div>
            )}

            <p className="text-sm font-extrabold">1. Payez {formatFCFA(pay.total)} par {label}</p>
            {kind === "link" ? (
              <a
                href={payHref ?? `/api/public/pay?m=${method}`}
                onClick={() => metaPixel.custom("ClicPayer", { payment_method: method, value: pay.total, order_id: pay.order_number })}
                target={payHref ? undefined : "_blank"}
                rel="noopener noreferrer nofollow"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5"
                style={{ background: method === "wave" ? "#1DC8F2" : method === "orange" ? "#FF7900" : "#1E3A34" }}
              >
                Payer {formatFCFA(pay.total)} avec {label} <ExternalLink className="h-4 w-4" />
              </a>
            ) : (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-background p-3">
                <span className="text-sm">
                  Envoyez au numéro <b className="text-base tracking-wide">{number ?? "…"}</b>
                </span>
                {number && (
                  <button type="button" onClick={() => { copy(number); metaPixel.custom("ClicPayer", { payment_method: method, value: pay.total, order_id: pay.order_number, via: "numero" }); }} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-bold">
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copié" : "Copier"}
                  </button>
                )}
              </div>
            )}
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Montant exact : {formatFCFA(pay.total)}. Si possible, écrivez « {pay.order_number} » dans le message du paiement.
            </p>

            <form onSubmit={send} className="mt-5 space-y-3 border-t border-border pt-5">
              <p className="text-sm font-extrabold">2. J'ai payé : envoyez la référence</p>
              <div>
                <label className="text-xs font-semibold">Référence de la transaction *</label>
                <input
                  value={txn}
                  onChange={(e) => setTxn(e.target.value)}
                  required
                  minLength={4}
                  maxLength={64}
                  placeholder={method === "wave" ? "T_XXXXXXXXXXXX" : "Référence du reçu"}
                  className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2.5 font-mono text-sm outline-none focus:border-primary"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">{TXN_HELP[method]}</p>
              </div>
              <div>
                <label className="text-xs font-semibold">Numéro qui a payé</label>
                <input
                  value={payer}
                  onChange={(e) => setPayer(e.target.value)}
                  type="tel"
                  maxLength={30}
                  className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
              </div>
              {error && <p className="text-sm font-semibold text-destructive">{error}</p>}
              <button
                type="submit"
                disabled={sending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1E3A34] px-4 py-3.5 text-sm font-extrabold text-white shadow-lg disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" /> {sending ? "Envoi..." : "J'ai payé — envoyer la référence"}
              </button>
              <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                Votre paiement est vérifié par notre équipe, puis confirmé par appel ou WhatsApp avant la livraison.
              </p>
            </form>

            <div className="mt-4 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 p-3 text-center">
              <p className="text-xs font-semibold">Vous ne trouvez pas la référence ?</p>
              <a
                href={waReceipt}
                onClick={() => {
                  metaPixel.contact("recu_whatsapp");
                  metaPixel.custom("PreuvePaiement", { payment_method: method, value: pay.total, order_id: pay.order_number, via: "whatsapp" });
                }}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-extrabold text-white shadow"
              >
                <MessageCircle className="h-4 w-4" /> Envoyer mon reçu sur WhatsApp
              </a>
              <p className="mt-1.5 text-[11px] text-muted-foreground">Le message est déjà écrit : ajoutez simplement la capture d'écran de votre reçu.</p>
            </div>

            <button type="button" onClick={switchToDelivery} className="mt-4 w-full text-center text-xs font-semibold text-muted-foreground underline underline-offset-2">
              Je préfère payer à la livraison
            </button>
          </>
        )}
      </div>
    </div>
  );
}
