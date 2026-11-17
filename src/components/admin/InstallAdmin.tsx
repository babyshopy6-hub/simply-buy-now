import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAdmin() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    setInstalled(standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    setIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
    const capture = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const done = () => { setInstalled(true); setPrompt(null); setHelp(false); };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", done); };
  }, []);
  if (installed) return null;
  return <>
    <Button variant="outline" className="w-full justify-start" onClick={async () => {
      if (!prompt) { setHelp(true); return; }
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        setPrompt(null);
        if (choice.outcome === "accepted") setInstalled(true);
      } catch { setPrompt(null); setHelp(true); }
    }}><Download /> Installer l’admin</Button>
    <Dialog open={help} onOpenChange={setHelp}><DialogContent><DialogHeader><DialogTitle className="flex items-center gap-2"><Smartphone /> BabiShop sur votre téléphone</DialogTitle></DialogHeader>
      <p className="text-sm text-muted-foreground">Ouvrez l’adresse de votre boutique suivie de /admin dans le navigateur de votre téléphone, hors de l’aperçu Lovable.</p>
      <p className="text-sm">{ios ? "Dans Safari : touchez Partager, puis « Sur l’écran d’accueil », activez « Ouvrir comme app » si proposé et touchez Ajouter." : "Dans Chrome sur Android : ouvrez le menu ⋮, puis « Ajouter à l’écran d’accueil » ou « Installer l’application »."}</p>
      <p className="text-sm text-muted-foreground">L’icône ouvre directement votre admin. Une connexion Internet et votre compte administrateur restent nécessaires.</p>
      <Button onClick={() => setHelp(false)}>Fermer</Button>
    </DialogContent></Dialog>
  </>;
}