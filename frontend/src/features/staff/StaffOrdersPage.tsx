import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { fetchStaffOrders } from "./api";
import { transitionOrderStatus } from "@/features/orders/api";
import { useOrdersRealtime } from "@/features/orders/useOrdersRealtime";
import { availableActionsForStaff, ORDER_ACTION_LABEL } from "./orderTransitions";
import { useAuth } from "@/auth/AuthProvider";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Pagination } from "@/components/ui/Pagination";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Select";
import { formatCurrency, formatDateTime, PAYMENT_METHOD_LABEL } from "@/lib/format";
import { apiErrorMessage } from "@/lib/api";
import { useToastStore } from "@/stores/toastStore";
import { PAYMENT_METHODS, type Order, type OrderAction, type OrderStatus, type PaymentMethod, type Table, type UserProfile } from "@/types";

const FILTERS: { label: string; value: OrderStatus | undefined }[] = [
  { label: "Pendientes", value: "PENDING" },
  { label: "Confirmados", value: "CONFIRMED" },
  { label: "Preparando", value: "PREPARING" },
  { label: "Listos", value: "READY" },
  { label: "Todos", value: undefined },
];

const PAGE_SIZE = 10;

// Acciones que no se pueden deshacer: se confirman antes de ejecutarlas
type FinalAction = "cancel" | "refund";

function finalActionMessage(order: Order, action: FinalAction) {
  const method = order.payment?.method;
  const money = method
    ? `Se cobraron ${formatCurrency(order.total)} con ${PAYMENT_METHOD_LABEL[method]}: el sistema no mueve el dinero, devuélveselo tú al cliente.`
    : "Este pedido no tiene un cobro registrado.";
  return action === "cancel"
    ? `El pedido se cancelará y sus productos volverán al stock. ${money}`
    : `El pedido quedará marcado como reembolsado. ${money}`;
}

export function StaffOrdersPage() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<OrderStatus | undefined>("PENDING");
  const [page, setPage] = useState(1);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [finalAction, setFinalAction] = useState<{ order: Order; action: FinalAction } | null>(null);
  const showToast = useToastStore((state) => state.showToast);

  const ordersQuery = useQuery({
    queryKey: ["staff-orders", status, page],
    queryFn: () => fetchStaffOrders(status, page, PAGE_SIZE),
    // Respaldo del tiempo real: si el aviso no llega, la lista igual se actualiza sola
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  function selectStatus(next: OrderStatus | undefined) {
    setStatus(next);
    setPage(1);
  }

  const mutation = useMutation({
    mutationFn: ({ id, action, payment }: { id: string; action: OrderAction; payment?: PaymentMethod }) =>
      transitionOrderStatus(id, action, payment),
    onSuccess: () => {
      setConfirmingId(null);
      queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
    onSettled: () => setFinalAction(null),
  });

  // RF18: al confirmar se registra cómo se cobró el pedido
  function handleAction(order: Order, action: OrderAction) {
    if (action === "confirm") {
      setPaymentMethod("CASH");
      setConfirmingId(order._id);
      return;
    }
    if (action === "cancel" || action === "refund") {
      setFinalAction({ order, action });
      return;
    }
    mutation.mutate({ id: order._id, action });
  }

  useOrdersRealtime({
    onNewOrder: () => {
      setBanner("Nuevo pedido recibido");
      queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    },
    onStatusChanged: () => {
      queryClient.invalidateQueries({ queryKey: ["staff-orders"] });
    },
  });

  useEffect(() => {
    if (!banner) return;
    const timeout = setTimeout(() => setBanner(null), 4000);
    return () => clearTimeout(timeout);
  }, [banner]);

  if (!profile) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">Pedidos</h1>
        {banner && (
          <span className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground">
            {banner}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <button
            key={filter.label}
            onClick={() => selectStatus(filter.value)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium ${
              status === filter.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-ink"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {ordersQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {ordersQuery.data && ordersQuery.data.orders.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">No hay pedidos en este estado.</p>
      )}

      {ordersQuery.data && ordersQuery.data.orders.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Pedido</th>
                <th className="px-4 py-3 font-medium">Hora</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Pago</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ordersQuery.data.orders.map((order) => {
                const table = typeof order.table === "object" ? (order.table as Table) : null;
                const customer = typeof order.customer === "object" ? (order.customer as UserProfile) : null;
                const who = customer?.name || customer?.email || order.guestName || "Cliente";
                const phone = customer?.phone || order.guestPhone;
                const actions = availableActionsForStaff(order.status, profile.role, !!order.payment?.method);

                return (
                  <tr key={order._id} className="border-t border-border align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">#{order._id.slice(-6).toUpperCase()}</p>
                      <div className="mt-1 flex flex-col gap-0.5">
                        {order.items.map((item, index) => (
                          <p key={index} className="text-xs text-muted">
                            {item.quantity}× {item.productName}
                          </p>
                        ))}
                      </div>
                      {order.notes && (
                        <p className="mt-2 max-w-60 break-words rounded-md border border-primary px-2 py-1 text-xs font-medium text-ink">
                          Nota: {order.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{formatDateTime(order.createdAt)}</td>
                    <td className="px-4 py-3 text-muted">
                      {order.type === "DINE_IN" ? `Mesa ${table?.number ?? ""}` : "Para llevar"}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {who}
                      {phone && (
                        <a
                          href={`tel:${phone}`}
                          aria-label={`Llamar a ${who}: ${phone}`}
                          className="mt-1 flex items-center gap-1 whitespace-nowrap font-medium text-primary hover:underline"
                        >
                          <Phone size={14} aria-hidden />
                          {phone}
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink">{formatCurrency(order.total)}</td>
                    <td className="px-4 py-3 text-muted">
                      {order.payment?.method ? PAYMENT_METHOD_LABEL[order.payment.method] : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {actions.map((action) => (
                          <Button
                            key={action}
                            variant={action === "cancel" ? "danger" : action === "refund" ? "secondary" : "primary"}
                            disabled={mutation.isPending}
                            onClick={() => handleAction(order, action)}
                          >
                            {ORDER_ACTION_LABEL[action]}
                          </Button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!confirmingId} onClose={() => setConfirmingId(null)} title="Confirmar pedido">
        <div className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Método de pago</label>
            <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABEL[method]}
                </option>
              ))}
            </Select>
          </div>
          <Button
            className="w-full"
            disabled={mutation.isPending}
            onClick={() => confirmingId && mutation.mutate({ id: confirmingId, action: "confirm", payment: paymentMethod })}
          >
            {mutation.isPending ? "Confirmando..." : "Confirmar y registrar pago"}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!finalAction}
        title={`${finalAction?.action === "refund" ? "Reembolsar" : "Cancelar"} pedido #${finalAction?.order._id.slice(-6).toUpperCase()}`}
        confirmLabel={finalAction?.action === "refund" ? "Sí, reembolsar" : "Sí, cancelar"}
        cancelLabel="Volver"
        loading={mutation.isPending}
        onConfirm={() => finalAction && mutation.mutate({ id: finalAction.order._id, action: finalAction.action })}
        onClose={() => setFinalAction(null)}
      >
        {finalAction && finalActionMessage(finalAction.order, finalAction.action)}
      </ConfirmDialog>

      {ordersQuery.data && (
        <Pagination
          page={ordersQuery.data.meta.page}
          totalPages={ordersQuery.data.meta.totalPages}
          total={ordersQuery.data.meta.total}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
