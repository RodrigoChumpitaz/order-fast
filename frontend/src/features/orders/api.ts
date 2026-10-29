import { api, type ApiSuccess } from "@/lib/api";
import { orderTokenHeaders } from "@/lib/orderAccess";
import type { Order, OrderAction, OrderReview, OrderTracking, PaymentMethod, WaitEstimate } from "@/types";

export async function fetchOrder(id: string): Promise<OrderTracking> {
  const { data } = await api.get<ApiSuccess<OrderTracking>>(`/orders/${id}`, { headers: orderTokenHeaders(id) });
  return data.data;
}

export async function fetchWaitEstimate(): Promise<WaitEstimate> {
  const { data } = await api.get<ApiSuccess<WaitEstimate>>("/orders/wait-estimate");
  return data.data;
}

export async function transitionOrderStatus(
  id: string,
  action: OrderAction,
  paymentMethod?: PaymentMethod,
): Promise<Order> {
  const { data } = await api.patch<ApiSuccess<Order>>(
    `/orders/${id}/status`,
    { action, paymentMethod },
    { headers: orderTokenHeaders(id) },
  );
  return data.data;
}

export async function reviewOrder(id: string, input: { rating: number; comment?: string }): Promise<OrderReview> {
  const { data } = await api.post<ApiSuccess<OrderReview>>(`/orders/${id}/review`, input, {
    headers: orderTokenHeaders(id),
  });
  return data.data;
}
