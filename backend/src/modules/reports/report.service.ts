import { OrderModel } from "../orders/order.model";
import { ProductModel } from "../products/product.model";
import { BusinessRuleError } from "../../shared/errors/AppError";
import { round2 } from "../../shared/utils/money";
import type { SummaryQuery } from "./report.schemas";

// Perú no tiene horario de verano: siempre UTC-5
const TIMEZONE = "America/Lima";
const UTC_OFFSET = "-05:00";
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 731;
// Por encima de este rango la serie se agrupa por mes en vez de por día
const DAILY_LIMIT_DAYS = 92;

// Solo cuenta como venta lo entregado: cancelados y reembolsados no suman
const SOLD = "DELIVERED";
const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "PREPARING", "READY"];

type Granularity = "day" | "month";

function limaDateKey(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: TIMEZONE }); // AAAA-MM-DD
}

function startOfLimaDay(isoDate: string) {
  return new Date(`${isoDate}T00:00:00${UTC_OFFSET}`);
}

export function resolveRange(query: SummaryQuery, now = new Date()) {
  const today = limaDateKey(now);
  const to = query.to ?? today;
  const from = query.from ?? limaDateKey(new Date(startOfLimaDay(to).getTime() - 29 * DAY_MS));
  const start = startOfLimaDay(from);
  const end = new Date(startOfLimaDay(to).getTime() + DAY_MS); // exclusivo
  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  if (days > MAX_RANGE_DAYS) throw new BusinessRuleError("El rango máximo es de 2 años.");
  const granularity: Granularity = days > DAILY_LIMIT_DAYS ? "month" : "day";
  // Periodo anterior de la misma duración, para comparar
  const previous = { start: new Date(start.getTime() - days * DAY_MS), end: start };
  return { from, to, start, end, days, granularity, previous };
}

/** Todas las claves del periodo (días o meses), para que la serie no tenga huecos */
function periodKeys(start: Date, end: Date, granularity: Granularity) {
  const keys: string[] = [];
  for (let t = start.getTime(); t < end.getTime(); t += DAY_MS) {
    const key = limaDateKey(new Date(t));
    const k = granularity === "day" ? key : key.slice(0, 7);
    if (keys[keys.length - 1] !== k) keys.push(k);
  }
  return keys;
}

async function kpis(start: Date, end: Date) {
  const [row] = await OrderModel.aggregate<{ revenue: number; orders: number; cancelled: number; total: number }>([
    { $match: { createdAt: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: null,
        revenue: { $sum: { $cond: [{ $eq: ["$status", SOLD] }, "$total", 0] } },
        orders: { $sum: { $cond: [{ $eq: ["$status", SOLD] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0] } },
        total: { $sum: 1 },
      },
    },
  ]);
  const revenue = round2(row?.revenue ?? 0);
  const orders = row?.orders ?? 0;
  const cancelled = row?.cancelled ?? 0;
  const total = row?.total ?? 0;
  return {
    revenue,
    orders,
    avgTicket: orders ? round2(revenue / orders) : 0,
    cancelled,
    cancellationRate: total ? round2((cancelled / total) * 100) : 0,
  };
}

export async function getSummary(query: SummaryQuery, now = new Date()) {
  const range = resolveRange(query, now);
  const soldInRange = { status: SOLD, createdAt: { $gte: range.start, $lt: range.end } };

  const [current, previous, salesRows, productRows, categoryRows, hourRows, paymentRows, activeOrders, products] =
    await Promise.all([
      kpis(range.start, range.end),
      kpis(range.previous.start, range.previous.end),

      OrderModel.aggregate<{ _id: Date; revenue: number; orders: number }>([
        { $match: soldInRange },
        {
          $group: {
            _id: { $dateTrunc: { date: "$createdAt", unit: range.granularity, timezone: TIMEZONE } },
            revenue: { $sum: "$total" },
            orders: { $sum: 1 },
          },
        },
      ]),

      // Ingresos por plato antes de descuentos por cupón (el cupón se aplica al pedido, no al plato)
      OrderModel.aggregate<{ _id: unknown; name: string; quantity: number; revenue: number }>([
        { $match: soldInRange },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.product",
            name: { $last: "$items.productName" },
            quantity: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.subtotal" },
          },
        },
      ]),

      OrderModel.aggregate<{ _id: string | null; quantity: number; revenue: number }>([
        { $match: soldInRange },
        { $unwind: "$items" },
        { $lookup: { from: "products", localField: "items.product", foreignField: "_id", as: "product" } },
        { $lookup: { from: "categories", localField: "product.category", foreignField: "_id", as: "category" } },
        {
          $group: {
            _id: { $first: "$category.name" },
            quantity: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.subtotal" },
          },
        },
        { $sort: { revenue: -1 } },
      ]),

      OrderModel.aggregate<{ _id: { dow: number; hour: number }; orders: number }>([
        { $match: soldInRange },
        {
          $group: {
            _id: {
              dow: { $dayOfWeek: { date: "$createdAt", timezone: TIMEZONE } },
              hour: { $hour: { date: "$createdAt", timezone: TIMEZONE } },
            },
            orders: { $sum: 1 },
          },
        },
      ]),

      OrderModel.aggregate<{ _id: string | null; orders: number; revenue: number }>([
        { $match: soldInRange },
        { $group: { _id: "$payment.method", orders: { $sum: 1 }, revenue: { $sum: "$total" } } },
        { $sort: { revenue: -1 } },
      ]),

      OrderModel.countDocuments({ status: { $in: ACTIVE_STATUSES } }),
      ProductModel.find({ isActive: true }).select("name").lean(),
    ]);

  const salesByKey = new Map(
    salesRows.map((row) => {
      const key = limaDateKey(row._id);
      return [range.granularity === "day" ? key : key.slice(0, 7), row] as const;
    }),
  );
  const sales = periodKeys(range.start, range.end, range.granularity).map((period) => ({
    period,
    revenue: round2(salesByKey.get(period)?.revenue ?? 0),
    orders: salesByKey.get(period)?.orders ?? 0,
  }));

  const sold = productRows.map((row) => ({
    productId: String(row._id),
    name: row.name,
    quantity: row.quantity,
    revenue: round2(row.revenue),
  }));
  const topProducts = [...sold].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 10);

  // Menos vendidos: platos activos de la carta, incluidos los que no se vendieron nada
  const soldById = new Map(sold.map((p) => [p.productId, p]));
  const bottomProducts = products
    .map((p) => soldById.get(String(p._id)) ?? { productId: String(p._id), name: p.name, quantity: 0, revenue: 0 })
    .sort((a, b) => a.quantity - b.quantity || a.revenue - b.revenue || a.name.localeCompare(b.name))
    .slice(0, 5);

  return {
    range: { from: range.from, to: range.to, granularity: range.granularity },
    kpis: { current, previous },
    activeOrders,
    sales,
    topProducts,
    bottomProducts,
    byCategory: categoryRows.map((row) => ({
      category: row._id ?? "Sin categoría",
      quantity: row.quantity,
      revenue: round2(row.revenue),
    })),
    // dow: 1 = lunes … 7 = domingo ($dayOfWeek de Mongo empieza en domingo = 1)
    peakHours: hourRows.map((row) => ({ dow: ((row._id.dow + 5) % 7) + 1, hour: row._id.hour, orders: row.orders })),
    paymentMethods: paymentRows.map((row) => ({
      method: row._id ?? "SIN_REGISTRO",
      orders: row.orders,
      revenue: round2(row.revenue),
    })),
  };
}
