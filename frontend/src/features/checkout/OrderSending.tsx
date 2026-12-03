import { useEffect, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";

const FILL_MS = 1000;
// Tiempo desde que el servidor acepta el pedido hasta pasar al seguimiento
export const ORDER_SENT_MS = 2400;

// Cubre la pantalla mientras se envía el pedido. El formulario sigue debajo:
// si el envío falla, la persona lo encuentra tal como lo dejó.
export function OrderSending({ orderId }: { orderId: string | null }) {
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    const timer = setTimeout(() => setFilled(true), FILL_MS);
    return () => clearTimeout(timer);
  }, [orderId]);

  return (
    <div className="fixed inset-0 z-40 flex animate-fade-in items-center justify-center bg-background px-6 motion-reduce:animate-none">
      <div role="status" className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <span
          key={String(filled)}
          className={`flex h-20 w-20 items-center justify-center rounded-full motion-reduce:animate-none ${
            filled ? "animate-pop bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
          }`}
        >
          {filled ? <Check size={40} strokeWidth={3} aria-hidden /> : <ShoppingBag size={36} aria-hidden />}
        </span>
        <div>
          <p className="font-display text-2xl font-bold text-ink">
            {filled ? "¡Pedido recibido!" : "Enviando tu pedido…"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {filled && orderId ? `Pedido #${orderId.slice(-6).toUpperCase()}` : "Un momento, por favor."}
          </p>
        </div>
        <ProgressBar percent={orderId ? 100 : 70} active={!filled} />
      </div>
    </div>
  );
}
