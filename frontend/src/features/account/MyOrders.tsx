import { useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/Pagination";
import { Spinner } from "@/components/ui/Spinner";
import { useOrdersRealtime } from "@/features/orders/useOrdersRealtime";
import { apiErrorMessage } from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type { OrderStatus, OrderTracking } from "@/types";
import { fetchMyOrders } from "./api";

const PAGE_SIZE = 5;
const FINISHED: OrderStatus[] = ["DELIVERED", "CANCELLED", "REFUNDED"];

function orderPlace(order: OrderTracking) {
  if (order.type !== "DINE_IN") return "Para recoger";
  return typeof order.table === "object" && order.table ? `Mesa ${order.table.number}` : "En mesa";
}

export function MyOrders() {
  const { profile } = useAuth();
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    // Por usuario: en un dispositivo compartido, la lista de uno no debe aparecerle al siguiente
    queryKey: ["my-orders", profile?._id, page],
    queryFn: () => fetchMyOrders(page, PAGE_SIZE),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
    refetchInterval: (query) =>
      query.state.data?.orders.some((order) => !FINISHED.includes(order.status)) ? 15_000 : false,
  });

  useOrdersRealtime({
    onStatusChanged: ({ orderId }) => {
      if (ordersQuery.data?.orders.some((order) => order._id === orderId)) ordersQuery.refetch();
    },
  });

  if (ordersQuery.isLoading) return <Spinner />;
  if (!ordersQuery.data) {
    return <p className="text-sm text-status-cancelled">{apiErrorMessage(ordersQuery.error)}</p>;
  }

  const { orders, meta } = ordersQuery.data;
  if (meta.total === 0) {
    return (
      <p className="text-sm text-muted">
        Todavía no tienes pedidos. Aquí verás los que hagas después de ingresar con tu cuenta.{" "}
        <Link to="/carta" className="font-medium text-primary hover:underline">
          Ver la carta
        </Link>
      </p>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-2">
        {orders.map((order) => (
          <li key={order._id}>
            <Link
              to={`/pedido/${order._id}`}
              className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-primary"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink">#{order._id.slice(-6).toUpperCase()}</span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="mt-1 truncate text-sm text-muted">
                  {order.items.map((item) => `${item.quantity}× ${item.productName}`).join(", ")}
                </p>
                <p className="text-xs text-muted">
                  {formatDateTime(order.createdAt)} · {orderPlace(order)}
                </p>
              </div>
              <span className="whitespace-nowrap text-sm font-semibold text-ink">{formatCurrency(order.total)}</span>
              <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
    </>
  );
}
