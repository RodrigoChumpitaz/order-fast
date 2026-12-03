import { api, type ApiSuccess } from "@/lib/api";
import type { Coupon, CouponTemplate, OrderTracking, PaginationMeta, PointsMovement, UserProfile } from "@/types";

export async function fetchMyOrders(
  page: number,
  limit: number,
): Promise<{ orders: OrderTracking[]; meta: PaginationMeta }> {
  const { data } = await api.get<ApiSuccess<OrderTracking[]>>("/orders/me", { params: { page, limit } });
  return {
    orders: data.data,
    meta: data.meta ?? { page, limit, total: data.data.length, totalPages: 1 },
  };
}

export async function fetchPointsBalance(): Promise<number> {
  const { data } = await api.get<ApiSuccess<{ balance: number }>>("/loyalty/points/me");
  return data.data.balance;
}

export async function fetchPointsHistory(): Promise<PointsMovement[]> {
  const { data } = await api.get<ApiSuccess<PointsMovement[]>>("/loyalty/points/me/history");
  return data.data;
}

export async function fetchCouponTemplates(): Promise<CouponTemplate[]> {
  const { data } = await api.get<ApiSuccess<CouponTemplate[]>>("/loyalty/coupon-templates");
  return data.data;
}

export async function fetchMyCoupons(): Promise<Coupon[]> {
  const { data } = await api.get<ApiSuccess<Coupon[]>>("/loyalty/coupons/me");
  return data.data;
}

export async function redeemCoupon(templateId: string): Promise<Coupon> {
  const { data } = await api.post<ApiSuccess<Coupon>>("/loyalty/coupons/redeem", { templateId });
  return data.data;
}

export async function updateMyProfile(input: { name?: string; phone?: string }): Promise<UserProfile> {
  const { data } = await api.patch<ApiSuccess<UserProfile>>("/users/me", input);
  return data.data;
}
