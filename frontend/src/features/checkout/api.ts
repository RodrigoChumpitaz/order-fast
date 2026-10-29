import { api, type ApiSuccess } from "@/lib/api";
import type { OrderTracking, OrderType } from "@/types";

export interface CreateOrderPayload {
  type: OrderType;
  table?: string;
  items: { product: string; quantity: number }[];
  notes?: string;
  guestName?: string;
  guestPhone?: string;
  couponCode?: string;
}

export interface CreatedOrder extends OrderTracking {
  guestAccessToken: string | null;
}

export async function createOrder(payload: CreateOrderPayload): Promise<CreatedOrder> {
  const { data } = await api.post<ApiSuccess<CreatedOrder>>("/orders", payload);
  return data.data;
}
