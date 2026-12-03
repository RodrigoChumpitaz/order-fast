import { api, type ApiSuccess } from "@/lib/api";

export interface ReportKpis {
  revenue: number;
  orders: number;
  avgTicket: number;
  cancelled: number;
  cancellationRate: number;
}

export interface ProductSales {
  productId: string;
  name: string;
  quantity: number;
  revenue: number;
}

export interface ReportSummary {
  range: { from: string; to: string; granularity: "day" | "month" };
  kpis: { current: ReportKpis; previous: ReportKpis };
  activeOrders: number;
  sales: { period: string; revenue: number; orders: number }[];
  topProducts: ProductSales[];
  bottomProducts: ProductSales[];
  byCategory: { category: string; quantity: number; revenue: number }[];
  /** dow: 1 = lunes … 7 = domingo */
  peakHours: { dow: number; hour: number; orders: number }[];
  paymentMethods: { method: string; orders: number; revenue: number }[];
}

export async function fetchReportSummary(from: string, to: string): Promise<ReportSummary> {
  const { data } = await api.get<ApiSuccess<ReportSummary>>("/reports/summary", { params: { from, to } });
  return data.data;
}

/** Fecha de hoy en Perú, AAAA-MM-DD */
export function limaToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
}

export function shiftDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
