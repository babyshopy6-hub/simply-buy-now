import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { KeyRound, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const schema = z
  .object({
    password: z.string().min(8, "8 caractères minimum").max(72, "72 caractères maximum"),
    confirm: z.string(),
    code: z.string().trim().regex(/^\d{6,10}$/, "Code reçu par email invalide"),
  })
  .refine((d) => d.password === d.confirm, { message: "Les mots de passe ne correspondent pas", path: ["confirm"] });

export function ChangePasswordCard({ email }: { email?: string | null }) {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [askConfirm, setAskConfirm] = useState(false);

  const sendCode = async () => {
    setSending(true);
    const { error } = await supabase.auth.reauthenticate();
    setSending(false);
    if (error) return toast.error("Envoi du code impossible : " + error.message);
    setSent(true);
    toast.success(`Code de vérification envoyé à ${email}`);
  };

  const review = (e: React.FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse({ password, confirm, code });
    if (!r.success) return toast.error(r.error.issues[0].message);
    setAskConfirm(true);
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password, nonce: code.trim() });
    setSaving(false);
    setAskConfirm(false);
    if (error) return toast.error("Échec : " + error.message);
    toast.success("Mot de passe mis à jour");
    setSent(false); setCode(""); setPassword(""); setConfirm("");
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-accent" />
        <h2 className="font-semibold">Changer mon mot de passe</h2>
      </div>
      {!sent ? (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-muted-foreground">
            Pour votre sécurité, un code de vérification sera envoyé à l'email admin <strong className="text-foreground">{email}</strong>.
          </p>
          <Button onClick={sendCode} disabled={sending || !email}>
            <Mail className="mr-2 h-4 w-4" />
            {sending ? "Envoi…" : "Recevoir le code par email"}
          </Button>
        </div>
      ) : (
        <form onSubmit={review} className="mt-3 grid gap-3 sm:grid-cols-3">
          <Input inputMode="numeric" placeholder="Code reçu par email" value={code} onChange={(e) => setCode(e.target.value)} />
          <Input type="password" autoComplete="new-password" placeholder="Nouveau mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Input type="password" autoComplete="new-password" placeholder="Confirmer le mot de passe" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button type="submit">Enregistrer</Button>
            <Button type="button" variant="outline" onClick={sendCode} disabled={sending}>Renvoyer le code</Button>
          </div>
        </form>
      )}

      <AlertDialog open={askConfirm} onOpenChange={setAskConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer le changement ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le mot de passe du compte {email} sera remplacé. Vous devrez utiliser le nouveau à la prochaine connexion.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); save(); }} disabled={saving}>
              {saving ? "Enregistrement…" : "Oui, changer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
