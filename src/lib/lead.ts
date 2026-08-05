const KEY = "babishop_lead_v1";

export type Lead = { name?: string | null; phone: string; email?: string | null };

export function getLead(): Lead | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Lead;
    return parsed?.phone ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLead(lead: Lead) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lead));
  } catch {
    /* ignore */
  }
}
