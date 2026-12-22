// Contrôle du lien secret dans les fonctions serveur de l'admin (côté TanStack Start).
// La partie pure (clé, cookie, page introuvable) est dans admin-gate.core.ts, chargée à l'entrée du site.
import { getRequest } from "@tanstack/react-start/server";
import { requestHasAdminGate } from "./admin-gate.core";

export { requestHasAdminGate };

/** Vrai si la requête en cours porte le laissez-passer du lien secret. */
export async function currentRequestHasAdminGate(): Promise<boolean> {
  return requestHasAdminGate(getRequest());
}

/** À appeler dans chaque fonction serveur réservée à l'admin. */
export async function assertAdminGate(): Promise<void> {
  if (!(await currentRequestHasAdminGate())) throw new Error("Forbidden: admin only");
}
