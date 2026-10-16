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
    code: z.string().trim().regex(/^\d{6,10}$/, "Entrez le code à 6 chiffres reçu par email"),
    password: z
      .string()
      .min(8, "8 caractères minimum")
      .max(72, "72 caractères maximum")
      .regex(/[a-z]/, "Ajoutez au moins une minuscule")
      .regex(/[A-Z]/, "Ajoutez au moins une majuscule")
      .regex(/\d/, "Ajoutez au moins un chiffre"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Les mots de passe ne correspondent pas", path: ["confirm"] });

function frError(msg: string) {
  if (/rate limit|security purposes/i.test(msg)) return "Trop de demandes. Patientez quelques minutes avant de redemander un code.";
  if (/nonce|otp|expired|invalid/i.test(msg)) return "Code invalide ou expiré. Demandez un nouveau code.";
  if (/at least one character/i.test(msg)) return "Le mot de passe doit contenir une minuscule, une majuscule et un chiffre.";
  if (/current password/i.test(msg)) return "Code de vérification manquant ou expiré. Demandez un nouveau code.";
  return msg;
}

export function ChangePasswordCard({ email }: { email?: string | null }) {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ask, setAsk] = useState(false);

  const sendCode = async () => {
    setSending(true);
    const { error } = await supabase.auth.reauthenticate();
    setSending(false);
    if (error) return toast.error(frError(error.message));
    setSent(true);
    toast.success(`Code envoyé à ${email} (vérifiez aussi les spams)`);
  };

  const review = (e: React.FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse({ code, password, confirm });
    if (!r.success) return toast.error(r.error.issues[0].message);
    setAsk(true);
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password, nonce: code.trim() });
    setSaving(false);
    setAsk(false);
    if (error) return toast.error(frError(error.message));
    toast.success("Mot de passe enregistré. Vous pouvez maintenant vous connecter avec.");
    setSent(false); setCode(""); setPassword(""); setConfirm("");
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-accent" />
        <h2 className="font-semibold">Changer mon mot de passe</h2>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Un code à 6 chiffres est envoyé à <strong className="text-foreground">{email}</strong> (expéditeur Supabase). Mot de passe : 8 caractères min., une minuscule, une majuscule et un chiffre.
      </p>
      {!sent ? (
        <Button className="mt-3" onClick={sendCode} disabled={sending || !email}>
          <Mail className="mr-2 h-4 w-4" />
          {sending ? "Envoi…" : "Recevoir le code par email"}
        </Button>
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

      <AlertDialog open={ask} onOpenChange={setAsk}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer le changement ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le mot de passe du compte {email} sera remplacé par le nouveau.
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
