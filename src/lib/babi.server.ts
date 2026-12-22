// BABI — le petit employé de BabiShop qui prévient le gérant sur Telegram (serveur uniquement).
//
// 1. Nouvelle commande   → photo, client, articles, total + boutons Valider / Refuser.
// 2. Preuve de paiement  → « Paiement à vérifier » + boutons Reçu / Pas reçu.
// 3. Résumé du soir      → commandes du jour, chiffre, ce qui attend encore.
// 4. Stock bas           → dans le résumé du soir, et sur demande (« stock »).
//
// Pas d'intelligence artificielle ici : des règles fixes, fiables et gratuites (API Telegram).
// BABI reste éteint, sans gêner les clients, tant que les secrets ci-dessous ne sont pas enregistrés dans Lovable :
//
//   TELEGRAM_BOT_TOKEN        clé du robot donnée par @BotFather
//   TELEGRAM_OWNER_CHAT_IDS   identifiant(s) Telegram du gérant (des chiffres), séparés par des virgules.
//                             Pour le connaître : écrire /start à BABI, il répond avec l'identifiant.
//   BABI_SECRET               mot de passe de 24 caractères minimum, choisi par nous :
//                             - Telegram le joint à chaque message envoyé au site (on refuse ceux qui ne l'ont pas) ;
//                             - GitHub l'utilise pour réveiller BABI le soir.
// Facultatif :
//   BABI_STOCK_MIN            seuil d'alerte de stock (défaut 2)

// BABI_TELEGRAM_API ne sert qu'aux essais en local (faux Telegram) ; en ligne, on parle au vrai Telegram.
const TG =
  typeof process !== "undefined" && process.env?.BABI_TELEGRAM_API?.startsWith("http://127.0.0.1:")
    ? process.env.BABI_TELEGRAM_API
    : "https://api.telegram.org";

type Cfg = { token: string; owners: string[]; secret: string; stockMin: number };

function env(name: string): string {
  return (typeof process !== "undefined" ? process.env?.[name] : undefined)?.trim() ?? "";
}

export function babiSecret(): string {
  const s = env("BABI_SECRET");
  return s.length >= 24 ? s : "";
}

/** Robot joignable (clé + secret). Les gérants peuvent encore manquer : BABI donne alors leur identifiant sur /start. */
function botBase(): Omit<Cfg, "owners"> | null {
  const token = env("TELEGRAM_BOT_TOKEN");
  const secret = babiSecret();
  if (!token || !secret) return null;
  const stock = Number.parseInt(env("BABI_STOCK_MIN"), 10);
  return { token, secret, stockMin: Number.isFinite(stock) && stock >= 0 ? stock : 2 };
}

export function botConfig(): Cfg | null {
  const base = botBase();
  if (!base) return null;
  const owners = env("TELEGRAM_OWNER_CHAT_IDS")
    .split(/[,;\s]+/)
    .filter((id) => /^-?\d{4,20}$/.test(id));
  return { ...base, owners };
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function checkSecret(given: string | null | undefined): boolean {
  const s = babiSecret();
  return !!s && !!given && sameText(given.trim(), s);
}

// ---------------------------------------------------------------------------
// Envoi
// ---------------------------------------------------------------------------

type Button = { id: string; title: string };

async function tg(
  cfg: Pick<Cfg, "token">,
  method: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; result?: any }> {
  // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    const res = await fetch(`${TG}/bot${cfg.token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      result?: unknown;
      description?: string;
    };
    if (!body.ok)
      console.error(`[BABI] Telegram ${method} refusé :`, body.description ?? res.status);
    return { ok: !!body.ok, result: body.result };
  } catch (e) {
    console.error(`[BABI] Telegram ${method} injoignable`, e);
    return { ok: false };
  }
}

/** Échappe le texte pour le mode HTML de Telegram. */
function h(s: string | number | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function cut(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

function keyboard(buttons?: Button[]) {
  return buttons?.length
    ? {
        reply_markup: {
          inline_keyboard: [buttons.map((b) => ({ text: b.title, callback_data: b.id }))],
        },
      }
    : {};
}

/** Message au gérant (HTML), avec photo en tête si possible. Repli sans photo si Telegram la refuse. */
async function sendTo(
  cfg: Cfg,
  chatId: string,
  msg: { html: string; buttons?: Button[]; imageUrl?: string | null },
) {
  if (msg.imageUrl && msg.html.length <= 1000) {
    const r = await tg(cfg, "sendPhoto", {
      chat_id: chatId,
      photo: msg.imageUrl,
      caption: msg.html,
      parse_mode: "HTML",
      ...keyboard(msg.buttons),
    });
    if (r.ok) return;
  }
  if (msg.imageUrl && msg.html.length > 1000) {
    await tg(cfg, "sendPhoto", { chat_id: chatId, photo: msg.imageUrl });
  }
  await tg(cfg, "sendMessage", {
    chat_id: chatId,
    text: cut(msg.html, 4000),
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...keyboard(msg.buttons),
  });
}

async function sendToOwners(cfg: Cfg, msg: Parameters<typeof sendTo>[2]) {
  await Promise.all(cfg.owners.map((id) => sendTo(cfg, id, msg)));
}

// ---------------------------------------------------------------------------
// Données
// ---------------------------------------------------------------------------

// BABI ne se sert PAS de la clé service_role (absente du site publié) : il appelle des fonctions
// de la base (supabase/migrations/20261222140000_babi_guichets.sql) avec la clé publique,
// et chacune vérifie d'abord son mot de passe BABI_SECRET.
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const url = env("SUPABASE_URL") || env("VITE_SUPABASE_URL");
  const key = env("SUPABASE_PUBLISHABLE_KEY") || env("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY manquants");
  const res = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_key: babiSecret(), ...args }),
  });
  if (!res.ok) throw new Error(`[BABI] ${fn} : ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

type OrderItem = {
  product_name: string;
  product_slug: string | null;
  quantity: number;
  unit_price: number;
  image_url: string | null;
  options: Record<string, string> | null;
};
type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_notes: string | null;
  subtotal: number;
  shipping_fee: number;
  total: number;
  status: string;
  payment_method: string | null;
  payment_status: string | null;
  payment_txn_id: string | null;
  payment_payer_phone: string | null;
  delivery_zone: string | null;
  created_at: string;
  order_items: OrderItem[];
};

async function loadOrder(by: { id?: string; number?: string }): Promise<Order | null> {
  try {
    const list = await rpc<Order[]>(
      "babi_orders",
      by.id ? { p_mode: "id", p_value: by.id } : { p_mode: "number", p_value: by.number ?? "" },
    );
    return list[0] ?? null;
  } catch (e) {
    console.error("[BABI] lecture commande", e instanceof Error ? e.message : e);
    return null;
  }
}

function fcfa(n: number): string {
  return `${Math.round(n || 0)
    .toLocaleString("fr-FR")
    .replace(/\u202f|\u00a0/g, " ")} F`;
}

function digits(v: string | null | undefined): string {
  return (v ?? "").replace(/\D/g, "");
}

/** Numéro ivoirien à 10 chiffres → format international, cliquable dans Telegram. */
function phone(v: string): string {
  const d = digits(v);
  return /^\d{10}$/.test(d) ? `+225${d}` : d ? `+${d}` : v;
}

const PAY_LABEL: Record<string, string> = {
  livraison: "à la livraison",
  wave: "Wave",
  orange: "Orange Money",
  mtn: "MTN MoMo",
  card: "carte",
};
const PAY_STATUS: Record<string, string> = {
  a_la_livraison: "paiement à la livraison",
  en_attente_paiement: "paiement en ligne pas encore envoyé",
  a_verifier: "preuve de paiement à vérifier",
  paye: "payé ✅",
  non_recu: "paiement non reçu",
};
const STATUS_LABEL: Record<string, string> = {
  nouvelle: "nouvelle",
  confirmee: "validée",
  expediee: "expédiée",
  livree: "livrée",
  annulee: "annulée",
};

function absoluteImage(url: string | null | undefined, origin: string): string | null {
  if (!url) return null;
  if (/^https:\/\//i.test(url)) return url;
  if (url.startsWith("/") && /^https:\/\//i.test(origin)) return `${origin}${url}`;
  return null; // Telegram doit pouvoir télécharger la photo depuis Internet
}

function itemLine(it: OrderItem): string {
  const opts =
    it.options && Object.keys(it.options).length
      ? ` (${Object.entries(it.options)
          .map(([k, v]) => `${k} : ${v}`)
          .join(", ")})`
      : "";
  const ref = it.product_slug ? `\n   <i>Réf. ${h(it.product_slug)}</i>` : "";
  return `• ${it.quantity} × ${h(it.product_name)}${h(opts)} — ${fcfa(it.unit_price * it.quantity)}${ref}`;
}

function orderHtml(o: Order, title: string): string {
  const pay = [
    o.payment_method ? (PAY_LABEL[o.payment_method] ?? o.payment_method) : null,
    o.payment_status ? PAY_STATUS[o.payment_status] : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return [
    `${title} <b>${h(o.order_number)}</b>`,
    "",
    `👤 ${h(o.customer_name)}`,
    `📞 ${h(phone(o.customer_phone))}`,
    `📍 ${h(o.customer_address)}${o.delivery_zone ? ` (${h(o.delivery_zone)})` : ""}`,
    o.customer_notes ? `📝 ${h(cut(o.customer_notes, 160))}` : null,
    "",
    ...(o.order_items ?? []).map(itemLine),
    "",
    `🚚 Livraison : ${fcfa(o.shipping_fee)}`,
    `💰 <b>Total : ${fcfa(o.total)}</b>`,
    pay ? `💳 ${h(pay)}` : null,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

/** Photos des autres articles (la première est déjà en tête du message à boutons). */
async function sendExtraPhotos(cfg: Cfg, o: Order, origin: string) {
  const photos = (o.order_items ?? [])
    .slice(1, 10)
    .map((it) => ({
      img: absoluteImage(it.image_url, origin),
      caption: `${it.quantity} × ${it.product_name}`,
    }))
    .filter((p): p is { img: string; caption: string } => !!p.img);
  if (!photos.length) return;
  await Promise.all(
    cfg.owners.map((id) =>
      photos.length === 1
        ? tg(cfg, "sendPhoto", {
            chat_id: id,
            photo: photos[0].img,
            caption: cut(photos[0].caption, 200),
          })
        : tg(cfg, "sendMediaGroup", {
            chat_id: id,
            media: photos.map((p) => ({
              type: "photo",
              media: p.img,
              caption: cut(p.caption, 200),
            })),
          }),
    ),
  );
}

// ---------------------------------------------------------------------------
// 1. Nouvelle commande
// ---------------------------------------------------------------------------

export async function notifyNewOrder(orderNumber: string, origin: string): Promise<void> {
  const cfg = botConfig();
  if (!cfg?.owners.length) return;
  const o = await loadOrder({ number: orderNumber });
  if (!o) return; // commande « piège à robots » : elle n'existe pas en base, on ne dit rien
  await sendOrderCard(cfg, o, origin);
}

async function sendOrderCard(cfg: Cfg, o: Order, origin: string) {
  await sendToOwners(cfg, {
    html: orderHtml(o, "🛍️ Nouvelle commande"),
    imageUrl: absoluteImage(o.order_items?.[0]?.image_url, origin),
    buttons: [
      { id: `ok:${o.id}`, title: "✅ Valider" },
      { id: `ko:${o.id}`, title: "❌ Refuser" },
    ],
  });
  await sendExtraPhotos(cfg, o, origin);
}

// ---------------------------------------------------------------------------
// 2. Preuve de paiement envoyée par le client
// ---------------------------------------------------------------------------

export async function notifyPaymentToCheck(orderNumber: string, origin: string): Promise<void> {
  const cfg = botConfig();
  if (!cfg?.owners.length) return;
  const o = await loadOrder({ number: orderNumber });
  if (!o || o.payment_status !== "a_verifier") return;
  await sendPaymentCard(cfg, o, origin);
}

async function sendPaymentCard(cfg: Cfg, o: Order, origin: string) {
  const lines = [
    `💸 <b>Paiement à vérifier</b> — ${h(o.order_number)}`,
    "",
    `👤 ${h(o.customer_name)}`,
    `💰 Montant attendu : <b>${fcfa(o.total)}</b>`,
    `💳 ${h(o.payment_method ? (PAY_LABEL[o.payment_method] ?? o.payment_method) : "?")}`,
    o.payment_txn_id ? `🔖 Référence : <code>${h(o.payment_txn_id)}</code>` : null,
    o.payment_payer_phone ? `📱 Payé depuis : ${h(phone(o.payment_payer_phone))}` : null,
    "",
    "Vérifie dans ton application de paiement, puis réponds :",
  ].filter((l) => l !== null) as string[];
  await sendToOwners(cfg, {
    html: lines.join("\n"),
    imageUrl: absoluteImage(o.order_items?.[0]?.image_url, origin),
    buttons: [
      { id: `paye:${o.id}`, title: "✅ Reçu" },
      { id: `nonrecu:${o.id}`, title: "❌ Pas reçu" },
    ],
  });
}

// ---------------------------------------------------------------------------
// 3 + 4. Résumé du soir et stock bas
// ---------------------------------------------------------------------------

async function lowStock(cfg: Cfg): Promise<{ name: string; stock: number }[]> {
  return rpc<{ name: string; stock: number }[]>("babi_low_stock", { p_min: cfg.stockMin });
}

function stockHtml(cfg: Cfg, s: { name: string; stock: number }[]): string {
  return s.length
    ? `📦 <b>Stock bas (≤ ${cfg.stockMin})</b>\n${s.map((p) => `• ${h(p.name)} : ${p.stock <= 0 ? "<b>ÉPUISÉ</b>" : p.stock}`).join("\n")}`
    : "📦 Stock : rien d'inquiétant";
}

export async function buildDailySummary(cfg: Cfg): Promise<string> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0); // Abidjan = GMT
  const s = await rpc<{
    today: { total: number; status: string; payment_status: string | null }[];
    waiting: number;
    to_check: number;
  }>("babi_summary", { p_since: start.toISOString() });
  const rows = s.today ?? [];
  const kept = rows.filter((r) => r.status !== "annulee");
  const revenue = kept.reduce((s, r) => s + (r.total || 0), 0);
  const paid = kept
    .filter((r) => r.payment_status === "paye")
    .reduce((s, r) => s + (r.total || 0), 0);
  const waiting = s.waiting;
  const toCheck = s.to_check;
  const stock = await lowStock(cfg);

  const date = new Date().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return [
    `📊 <b>Résumé BabiShop — ${h(date)}</b>`,
    "",
    `🛍️ Commandes du jour : <b>${kept.length}</b>${rows.length > kept.length ? ` (+${rows.length - kept.length} annulée(s))` : ""}`,
    `💰 Montant des commandes : <b>${fcfa(revenue)}</b>`,
    `✅ Déjà payé en ligne : ${fcfa(paid)}`,
    "",
    `⏳ Commandes à valider : <b>${waiting ?? 0}</b>`,
    `💸 Paiements à vérifier : <b>${toCheck ?? 0}</b>`,
    "",
    stockHtml(cfg, stock),
    "",
    "Écris <b>commandes</b> pour revoir celles qui attendent.",
  ].join("\n");
}

export async function sendDailySummary(): Promise<boolean> {
  const cfg = botConfig();
  if (!cfg?.owners.length) return false;
  await sendToOwners(cfg, { html: await buildDailySummary(cfg) });
  return true;
}

// ---------------------------------------------------------------------------
// Branchement : Telegram doit savoir où envoyer les réponses du gérant
// ---------------------------------------------------------------------------

/** Indique à Telegram l'adresse du site (une seule fois suffit, sans danger si on le refait). */
export async function ensureWebhook(origin: string): Promise<boolean> {
  const base = botBase();
  if (!base || !/^https:\/\//i.test(origin)) return false;
  const url = `${origin}/api/public/telegram`;
  const info = await tg(base, "getWebhookInfo", {});
  if (info.ok && info.result?.url === url) return true;
  const r = await tg(base, "setWebhook", {
    url,
    secret_token: base.secret,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  return r.ok;
}

/** Message d'essai + branchement. */
export async function sendTestMessage(
  origin: string,
): Promise<{ webhook: boolean; owners: number }> {
  const cfg = botConfig();
  if (!cfg) return { webhook: false, owners: 0 };
  const webhook = await ensureWebhook(origin);
  await sendToOwners(cfg, {
    html: "👋 <b>BABI est branché !</b>\nJe te préviendrai ici de chaque commande de BabiShop à valider.\n\nÉcris <b>aide</b> pour voir ce que je sais faire.",
  });
  return { webhook, owners: cfg.owners.length };
}

// ---------------------------------------------------------------------------
// Réponses du gérant (webhook Telegram)
// ---------------------------------------------------------------------------

type Update = {
  message?: { chat?: { id?: number }; from?: { id?: number }; text?: string };
  callback_query?: {
    id: string;
    from?: { id?: number };
    data?: string;
    message?: { message_id?: number; chat?: { id?: number } };
  };
};

const UUID = /^[0-9a-f-]{36}$/i;

async function say(cfg: Cfg, chatId: string, html: string) {
  await tg(cfg, "sendMessage", {
    chat_id: chatId,
    text: cut(html, 4000),
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  });
}

async function setOrderStatus(id: string, from: string, to: string): Promise<boolean> {
  if (from !== "nouvelle") return false; // la base n'accepte que : nouvelle → confirmée / annulée
  return (await rpc<boolean>("babi_set_status", { p_id: id, p_to: to })) === true;
}

// Même règle que l'admin : paiement reçu sur une commande nouvelle → elle devient « confirmée » (fait dans la base).
async function setPayment(id: string, status: "paye" | "non_recu"): Promise<boolean> {
  return (await rpc<boolean>("babi_set_payment", { p_id: id, p_status: status })) === true;
}

/** Renvoie au gérant tout ce qui attend une décision. */
async function sendPending(cfg: Cfg, origin: string) {
  const w = await rpc<Order[]>("babi_orders", { p_mode: "pending" });
  const c = (await rpc<Order[]>("babi_orders", { p_mode: "to_check" })).filter(
    (o) => !w.some((x) => x.id === o.id),
  );
  if (!w.length && !c.length)
    return sendToOwners(cfg, { html: "👌 Rien en attente pour le moment." });
  for (const o of w) await sendOrderCard(cfg, o, origin);
  for (const o of c) await sendPaymentCard(cfg, o, origin);
}

const HELP = [
  "🤖 <b>BABI — ce que tu peux m'écrire</b>",
  "• <b>commandes</b> : revoir ce qui attend ta décision",
  "• <b>résumé</b> : le point de la journée",
  "• <b>stock</b> : les produits presque épuisés",
].join("\n");

export async function handleUpdate(update: Update, origin: string): Promise<void> {
  const base = botBase();
  if (!base) return;
  const cfg = botConfig()!;

  // Clic sur un bouton
  const cb = update.callback_query;
  if (cb) {
    const chatId = String(cb.message?.chat?.id ?? cb.from?.id ?? "");
    const from = String(cb.from?.id ?? "");
    if (!cfg.owners.includes(from)) {
      await tg(cfg, "answerCallbackQuery", { callback_query_id: cb.id, text: "Robot privé." });
      return;
    }
    const [action, orderId] = (cb.data ?? "").split(":");
    if (!orderId || !UUID.test(orderId)) {
      await tg(cfg, "answerCallbackQuery", { callback_query_id: cb.id });
      return;
    }
    const before = await loadOrder({ id: orderId });
    const num = h(before?.order_number ?? "?");
    let text: string;
    try {
      text = await applyButton(action, orderId, num, before);
    } catch (e) {
      console.error("[BABI] bouton", e instanceof Error ? e.message : e);
      await tg(cfg, "answerCallbackQuery", {
        callback_query_id: cb.id,
        text: "Base injoignable, réessaie dans un instant.",
      });
      return;
    }
    await tg(cfg, "answerCallbackQuery", { callback_query_id: cb.id });
    // On retire les boutons du message pour ne pas cliquer deux fois.
    if (cb.message?.message_id)
      await tg(cfg, "editMessageReplyMarkup", {
        chat_id: chatId,
        message_id: cb.message.message_id,
        reply_markup: { inline_keyboard: [] },
      });
    await say(cfg, chatId, text);
    return;
  }

  // Message écrit
  const m = update.message;
  if (!m?.chat?.id) return;
  const chatId = String(m.chat.id);
  const from = String(m.from?.id ?? m.chat.id);
  if (!cfg.owners.includes(from)) {
    // Utile pour le branchement : la personne découvre son identifiant. Aucune donnée de la boutique n'est donnée.
    await say(
      cfg,
      chatId,
      `🔒 Ce robot est privé.\nTon identifiant Telegram : <code>${h(from)}</code>`,
    );
    return;
  }
  const word = (m.text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/^\//, "");
  try {
    if (/^(commandes?|attente|voir)\b/.test(word)) await sendPending(cfg, origin);
    else if (/^(resume|bilan|point)\b/.test(word))
      await say(cfg, chatId, await buildDailySummary(cfg));
    else if (/^stock\b/.test(word)) await say(cfg, chatId, stockHtml(cfg, await lowStock(cfg)));
    else await say(cfg, chatId, HELP);
  } catch (e) {
    console.error("[BABI] commande écrite", e instanceof Error ? e.message : e);
    await say(
      cfg,
      chatId,
      "⚠️ Je n'arrive pas à lire la boutique pour le moment. Réessaie dans un instant.",
    );
  }
}

/** Effet d'un bouton Valider / Refuser / Reçu / Pas reçu ; renvoie la réponse à afficher. */
async function applyButton(
  action: string,
  orderId: string,
  num: string,
  before: Order | null,
): Promise<string> {
  let text: string;
  if (action === "ok" || action === "ko") {
    const done = await setOrderStatus(
      orderId,
      "nouvelle",
      action === "ok" ? "confirmee" : "annulee",
    );
    text = done
      ? action === "ok"
        ? `✅ Commande <b>${num}</b> validée. Pense à appeler le client pour la livraison.`
        : `❌ Commande <b>${num}</b> refusée (annulée).`
      : `ℹ️ Commande <b>${num}</b> déjà traitée (statut : ${h(STATUS_LABEL[before?.status ?? ""] ?? before?.status ?? "?")}).`;
  } else if (action === "paye" || action === "nonrecu") {
    const done = await setPayment(orderId, action === "paye" ? "paye" : "non_recu");
    text = done
      ? action === "paye"
        ? `✅ Paiement de <b>${num}</b> reçu. La commande est confirmée.`
        : `❌ Paiement de <b>${num}</b> non reçu. Le client pourra renvoyer une preuve.`
      : `ℹ️ Paiement de <b>${num}</b> déjà traité.`;
  } else {
    text = "ℹ️ Bouton inconnu.";
  }
  return text;
}
