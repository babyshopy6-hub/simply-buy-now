export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

export async function requireAdmin(supabase: any, userId: string) {
  await (await import("./admin-gate.server")).assertAdminGate(); // lien secret obligatoire
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin only");
}

export function getOpenRouterKey(): string | undefined {
  return process.env.OPENROUTER_API_KEY || process.env["OPENROUTER_API_KEY"] || undefined;
}
