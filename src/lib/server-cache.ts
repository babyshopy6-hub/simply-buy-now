// Petit cache mémoire côté serveur pour les lectures publiques (produits, réglages, zones…).
// Sous forte affluence, des centaines de visiteurs partagent la même réponse pendant quelques
// secondes au lieu d'interroger la base chacun leur tour. Les requêtes simultanées pour la
// même clé attendent la même promesse (pas de « ruée » sur la base à l'expiration).
// Les modifications faites dans l'admin apparaissent sur le site au plus tard après TTL.

type Entry = { at: number; ttl: number; value: Promise<unknown> };
const store = new Map<string, Entry>();
const MAX_ENTRIES = 500;

export const PUBLIC_TTL = 30_000;

export function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && now - hit.at < hit.ttl) return hit.value as Promise<T>;

  const value = load();
  store.set(key, { at: now, ttl, value });
  // Une erreur ne reste pas en cache : la prochaine requête réessaie.
  value.catch(() => {
    if (store.get(key)?.value === value) store.delete(key);
  });
  if (store.size > MAX_ENTRIES) {
    for (const [k, e] of store) if (now - e.at >= e.ttl) store.delete(k);
    if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
  }
  return value;
}
