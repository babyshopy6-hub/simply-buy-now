// Porte d'entrée secrète de l'administration BabiShop.
//
// L'admin n'est PAS accessible depuis la boutique : /admin répond « Page introuvable »
// tant que le navigateur n'est pas passé une fois par le lien secret /entree/<clé>.
// Ce passage dépose un cookie protégé (HttpOnly : illisible par les scripts de la page).
//
// C'est une couche en plus, pas la seule : derrière, il faut toujours le mot de passe
// d'un compte qui a le rôle « admin » dans la base, et la base refuse tout le reste (RLS).
//
// Seule l'empreinte SHA-256 de la clé est écrite ici : la clé elle-même n'est ni dans le code,
// ni dans le site envoyé aux visiteurs. Pour changer de clé sans toucher au code, définir
// la variable d'environnement ADMIN_GATE_HASH (empreinte SHA-256 hexadécimale de la nouvelle clé).
//
// ⚠️ Ce fichier est chargé tout à l'entrée du site (src/server.ts), avant TanStack Start.
// Il ne doit importer AUCUNE bibliothèque (ni @tanstack/*, ni supabase) : le 2026-12-22, un import
// de @tanstack/react-start/server ici a fait planter tout le site publié (createCsrfMiddleware introuvable).
// Ce qui a besoin de TanStack va dans admin-gate.server.ts.

const DEFAULT_GATE_HASH = "d7068cf6d5d237175fd6df5efad667c42d572c282f653b45b827cc0630589575";

export const ADMIN_GATE_COOKIE = "bs_gate";
export const ADMIN_GATE_ENTRY = "/entree/";
const MAX_AGE_SECONDS = 400 * 24 * 60 * 60; // maximum accepté par les navigateurs

function gateHash(): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  const fromEnv = proc?.env?.ADMIN_GATE_HASH;
  return (fromEnv && /^[0-9a-f]{64}$/i.test(fromEnv) ? fromEnv : DEFAULT_GATE_HASH).toLowerCase();
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Comparaison à temps constant (ne laisse pas deviner la clé au chronomètre).
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isValidGateKey(key: string | null | undefined): Promise<boolean> {
  if (!key || key.length < 16 || key.length > 200) return false;
  return sameText(await sha256Hex(key), gateHash());
}

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function requestHasAdminGate(request: Request | undefined | null): Promise<boolean> {
  return isValidGateKey(readCookie(request?.headers?.get("cookie") ?? null, ADMIN_GATE_COOKIE));
}

function isAdminPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/admin.webmanifest"
  );
}

const NOT_FOUND_HTML = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page introuvable</title></head><body style="font-family:system-ui,sans-serif;background:#0b0f17;color:#e5e7eb;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0"><div style="text-align:center;padding:24px"><h1 style="font-size:28px;margin:0 0 8px">Page introuvable</h1><p style="opacity:.7;margin:0 0 20px">Cette page n'existe pas.</p><a href="/" style="color:#f5b301">Retour à la boutique</a></div></body></html>`;

function notFound(): Response {
  return new Response(NOT_FOUND_HTML, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

/**
 * Filtre placé devant tout le site (src/server.ts).
 * Renvoie une réponse pour /entree/<clé> et pour /admin sans laissez-passer ; sinon null (on continue).
 */
export async function handleAdminGate(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path.startsWith(ADMIN_GATE_ENTRY)) {
    const key = decodeURIComponent(path.slice(ADMIN_GATE_ENTRY.length).replace(/\/+$/, ""));
    if (!(await isValidGateKey(key))) return notFound();
    const secure = url.protocol === "https:" ? "; Secure" : "";
    return new Response(null, {
      status: 302,
      headers: {
        location: "/admin",
        "set-cookie": `${ADMIN_GATE_COOKIE}=${encodeURIComponent(key)}; Path=/; Max-Age=${MAX_AGE_SECONDS}; HttpOnly; SameSite=Lax${secure}`,
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
        "x-robots-tag": "noindex, nofollow",
      },
    });
  }

  if (isAdminPath(path) && !(await requestHasAdminGate(request))) return notFound();
  return null;
}
