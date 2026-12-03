import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchOrder, transitionOrderStatus } from "./api";
import { useOrdersRealtime } from "./useOrdersRealtime";
import { Spinner } from "@/components/ui/Spinner";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { formatCurrency, getOrderProgress, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/format";
import { ReviewForm } from "./ReviewForm";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { apiErrorMessage } from "@/lib/api";
import { useToastStore } from "@/stores/toastStore";

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const orderQuery = useQuery({
    queryKey: ["order", id],
    queryFn: () => fetchOrder(id!),
    enabled: !!id,
    refetchInterval: 15_000,
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: () => transitionOrderStatus(id!, "cancel"),
    onSuccess: () => {
      showToast("Pedido cancelado");
      queryClient.invalidateQueries({ queryKey: ["order", id] });
      queryClient.invalidateQueries({ queryKey: ["my-coupons"] });
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
    onSettled: () => setConfirmingCancel(false),
  });

  useOrdersRealtime({
    onStatusChanged: (payload) => {
      if (payload.orderId === id) {
        queryClient.invalidateQueries({ queryKey: ["order", id] });
      }
    },
  });

  if (orderQuery.isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!orderQuery.data) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-2 py-24 text-center">
        <p className="text-sm font-medium text-ink">No encontramos ese pedido.</p>
        <p className="text-sm text-muted">
          El seguimiento solo está disponible en el dispositivo y navegador donde se hizo el pedido, o iniciando sesión
          con la cuenta que lo realizó. Si necesitas ayuda, consulta al personal.
        </p>
      </div>
    );
  }

  const order = orderQuery.data;
  const progress = getOrderProgress(order.status);
  const table = typeof order.table === "object" ? order.table : null;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">Pedido #{order._id.slice(-6).toUpperCase()}</h1>
        <OrderStatusBadge status={order.status} />
      </div>

      <p className="text-sm text-muted">{order.type === "DINE_IN" ? `Mesa ${table?.number ?? ""}` : "Para recoger"}</p>

      <ProgressBar percent={progress} active={progress < 100} />

      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-col gap-1">
          {order.items.map((item, index) => (
            <div key={index} className="flex justify-between text-sm text-muted">
              <span>
                {item.quantity}× {item.productName}
              </span>
              <span>{formatCurrency(item.subtotal)}</span>
            </div>
          ))}
        </div>
        {order.discount > 0 && (
          <div className="mt-3 flex justify-between border-t border-border pt-3 text-sm text-muted">
            <span>Descuento por cupón</span>
            <span>−{formatCurrency(order.discount)}</span>
          </div>
        )}
        <div className="mt-3 flex justify-between border-t border-border pt-3 font-semibold text-ink">
          <span>Total</span>
          <span>{formatCurrency(order.total)}</span>
        </div>
        {order.paymentMethod && (
          <p className="mt-2 text-xs text-muted">Pagado con {PAYMENT_METHOD_LABEL[order.paymentMethod]}</p>
        )}
        {order.pointsEarned > 0 && (
          <p className="mt-1 text-xs text-muted">Ganaste {order.pointsEarned} puntos con este pedido</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="font-display text-base font-semibold text-ink">Historial</h2>
        {order.statusHistory.map((entry, index) => (
          <div key={index} className="flex items-center justify-between text-sm">
            <span className="text-ink">{ORDER_STATUS_LABEL[entry.status]}</span>
            <span className="text-muted">{new Date(entry.date).toLocaleTimeString("es-PE")}</span>
          </div>
        ))}
      </div>

      {order.status === "DELIVERED" && <ReviewForm orderId={order._id} review={order.review} />}

      {order.status === "PENDING" && (
        <Button variant="danger" onClick={() => setConfirmingCancel(true)} className="w-full">
          Cancelar pedido
        </Button>
      )}

      <ConfirmDialog
        open={confirmingCancel}
        title="Cancelar pedido"
        confirmLabel="Sí, cancelar"
        cancelLabel="Volver"
        loading={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
        onClose={() => setConfirmingCancel(false)}
      >
        ¿Seguro que quieres cancelar tu pedido?
      </ConfirmDialog>
    </div>
  );
}
