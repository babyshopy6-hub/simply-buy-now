// Mémorise sur l'appareil du client ses dernières commandes (numéro + téléphone),
// pour qu'il retrouve le suivi de son paiement même après avoir fermé la page.
const KEY = "babishop_orders";

export type RememberedOrder = { n: string; phone: string; at: number };

export function rememberOrder(n: string, phone: string) {
  try {
    const list = recallOrders().filter((o) => o.n !== n);
    list.unshift({ n, phone, at: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)));
  } catch {
    /* stockage indisponible : le client pourra saisir son téléphone */
  }
}

export function recallOrders(): RememberedOrder[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as RememberedOrder[]) : [];
    return Array.isArray(list) ? list.filter((o) => o && typeof o.n === "string" && typeof o.phone === "string") : [];
  } catch {
    return [];
  }
}

export function recallPhone(n: string): string | null {
  return recallOrders().find((o) => o.n === n)?.phone ?? null;
}
