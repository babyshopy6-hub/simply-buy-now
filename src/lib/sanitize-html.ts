// Nettoyage du HTML des descriptions produit avant affichage (défense en profondeur :
// si un compte admin était compromis, un script glissé dans une description ne s'exécuterait pas).
// Garde la mise en forme simple (gras, listes, liens, titres…) et retire tout ce qui peut exécuter du code.
const BLOCKED_TAGS = /<\s*(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math|frame|frameset|applet|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*\/?\s*(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math|frame|frameset|applet|template)\b[^>]*>/gi;
const EVENT_ATTRS = /\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URLS = /\s+(href|src|xlink:href|action|formaction|srcset|background|poster)\s*=\s*("\s*(javascript|vbscript|data):[^"]*"|'\s*(javascript|vbscript|data):[^']*'|(javascript|vbscript|data):[^\s>]*)/gi;
const STYLE_EXPR = /\s+style\s*=\s*("[^"]*(expression|url\s*\(|javascript:)[^"]*"|'[^']*(expression|url\s*\(|javascript:)[^']*')/gi;

export function sanitizeHtml(html: string): string {
  let out = String(html ?? "");
  let prev: string;
  // Répété pour déjouer les imbrications du type <scr<script>ipt>.
  do {
    prev = out;
    out = out.replace(BLOCKED_TAGS, "").replace(EVENT_ATTRS, "").replace(DANGEROUS_URLS, "").replace(STYLE_EXPR, "");
  } while (out !== prev);
  // Liens externes : jamais d'accès à la page d'origine.
  return out.replace(/<a\b(?![^>]*\brel=)([^>]*)>/gi, '<a$1 rel="noopener noreferrer nofollow">');
}
