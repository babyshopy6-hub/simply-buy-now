import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Uses the recovery-link flow: works for Google-only accounts (no current password)
// and the recovery session is exempt from the "current password required" rule.
export function ChangePasswordCard({ email }: { email?: string | null }) {
  const [ask, setAsk] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const send = async () => {
    if (!email) return;
    setSending(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth?mode=recovery&redirect=${encodeURIComponent("/admin")}`,
    });
    setSending(false);
    setAsk(false);
    if (error) return toast.error("Envoi impossible : " + error.message);
    setSent(true);
    toast.success(`Lien envoyé à ${email}`);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-accent" />
        <h2 className="font-semibold">Changer mon mot de passe</h2>
      </div>
      <div className="mt-3 space-y-3 text-sm">
        <p className="text-muted-foreground">
          Un lien sécurisé sera envoyé à l'email admin <strong className="text-foreground">{email}</strong>. Ouvrez-le pour choisir le nouveau mot de passe (8 caractères min., avec une minuscule, une majuscule et un chiffre).
        </p>
        {sent && <p className="text-primary">Email envoyé — vérifiez aussi vos spams.</p>}
        <Button onClick={() => setAsk(true)} disabled={sending || !email}>
          <Mail className="mr-2 h-4 w-4" />
          {sent ? "Renvoyer le lien" : "Recevoir le lien par email"}
        </Button>
      </div>

      <AlertDialog open={ask} onOpenChange={setAsk}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Changer le mot de passe ?</AlertDialogTitle>
            <AlertDialogDescription>
              Un lien de changement sera envoyé à {email}. Le mot de passe ne change qu'après validation du nouveau via ce lien.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); send(); }} disabled={sending}>
              {sending ? "Envoi…" : "Oui, envoyer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
