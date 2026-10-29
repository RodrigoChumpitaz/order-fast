import { api, type ApiSuccess } from "@/lib/api";
import type { Coupon, CouponTemplate, PointsMovement, UserProfile } from "@/types";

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
