import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, X } from "lucide-react";
import { getOrderPayment } from "@/lib/payment.functions";
import { recallOrders, type RememberedOrder } from "@/lib/order-memory";
import { formatFCFA } from "@/lib/products";

const MAX_AGE = 7 * 24 * 3600 * 1000;
const HIDE_KEY = "babishop_pay_banner_hidden";

/**
 * Rappel affiché sur tout le site tant que le client n'a pas envoyé la preuve de son paiement
 * (commande mémorisée sur son téléphone, moins de 7 jours). Un clic le ramène à sa page de paiement.
 */
export function PendingPaymentBanner() {
  const [last, setLast] = useState<RememberedOrder | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const o = recallOrders().find((x) => Date.now() - x.at < MAX_AGE) ?? null;
    setLast(o);
    try {
      setHidden(sessionStorage.getItem(HIDE_KEY) === o?.n);
    } catch {}
  }, []);

  const getFn = useServerFn(getOrderPayment);
  const { data } = useQuery({
    queryKey: ["order-payment", last?.n, last?.phone],
    queryFn: () => getFn({ data: { order_number: last!.n, phone: last!.phone } }),
    enabled: !!last && !hidden,
    staleTime: 2 * 60_000,
    retry: false,
  });

  if (!last || hidden || !data) return null;
  if (data.payment_status !== "en_attente_paiement" && data.payment_status !== "non_recu") return null;

  const notFound = data.payment_status === "non_recu";
  return (
    <div className={notFound ? "bg-destructive text-destructive-foreground" : "bg-[#F59E0B] text-white"}>
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-[12px] sm:text-sm">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <Link
          to="/order-confirmation"
          search={{ n: data.order_number }}
          className="flex flex-1 items-center gap-1 font-semibold underline-offset-2 hover:underline"
        >
          {notFound
            ? `Paiement non retrouvé pour la commande ${data.order_number} : vérifiez votre référence`
            : `Commande ${data.order_number} : terminez votre paiement de ${formatFCFA(data.total)}`}
          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
        </Link>
        <button
          type="button"
          aria-label="Masquer le rappel"
          onClick={() => {
            setHidden(true);
            try {
              sessionStorage.setItem(HIDE_KEY, data.order_number);
            } catch {}
          }}
          className="rounded p-1 hover:bg-black/10"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
