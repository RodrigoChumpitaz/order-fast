import type { Express } from "express";
import request from "supertest";
import { authHeader as auth, seedProduct, startTestApp, stopTestApp } from "../../test/testApp";

jest.mock("jose", () => ({
  createRemoteJWKSet: jest.fn(() => ({})),
  jwtVerify: jest.fn(async (token: string) => ({ payload: { sub: token, email: `${token}@test.local` } })),
}));
jest.mock("@vercel/functions", () => ({ waitUntil: jest.fn() }));
jest.mock("../../config/realtime", () => ({ broadcastRealtimeEvent: jest.fn(async () => {}) }));

jest.setTimeout(60_000);

let app: Express;

beforeAll(async () => {
  app = await startTestApp();
  const { UserModel } = await import("../users/user.model");
  await UserModel.create([
    { supabaseUserId: "staff-1", email: "staff@test.local", role: "STAFF" },
    { supabaseUserId: "admin-1", email: "admin@test.local", role: "ADMIN" },
  ]);
});

afterAll(stopTestApp);

// Crea un pedido con fecha fija (hora de Perú, UTC-5)
async function order(product: { _id: unknown; name: string }, opts: { at: string; qty: number; price: number; status: string; method?: string }) {
  const { OrderModel } = await import("../orders/order.model");
  const subtotal = opts.qty * opts.price;
  const created = await OrderModel.create({
    guestName: "Ana",
    type: "TAKEAWAY",
    items: [{ product: product._id, productName: product.name, unitPrice: opts.price, quantity: opts.qty, subtotal }],
    subtotal,
    total: subtotal,
    status: opts.status,
    payment: { method: opts.method ?? null },
  });
  await OrderModel.collection.updateOne({ _id: created._id }, { $set: { createdAt: new Date(opts.at) } });
}

const summary = (query: string, user = "admin-1") => request(app).get(`/api/v1/reports/summary${query}`).set(auth(user));

describe("Reportes", () => {
  it("solo el administrador puede ver los reportes", async () => {
    expect((await summary("", "staff-1")).status).toBe(403);
    expect((await request(app).get("/api/v1/reports/summary")).status).toBe(401);
    expect((await summary("")).status).toBe(200);
  });

  it("suma solo lo entregado, agrupa por día de Perú y ordena los platos", async () => {
    const pie = await seedProduct(null);
    const cafe = await seedProduct(null);
    await seedProduct(null); // un plato activo sin ventas

    // 1 dic 23:30 en Perú = 2 dic 04:30 UTC: debe contar como 1 de diciembre
    await order(pie, { at: "2026-12-02T04:30:00Z", qty: 3, price: 2.5, status: "DELIVERED", method: "YAPE" });
    await order(cafe, { at: "2026-12-02T15:00:00Z", qty: 1, price: 6, status: "DELIVERED", method: "CASH" });
    await order(cafe, { at: "2026-12-02T16:00:00Z", qty: 2, price: 6, status: "CANCELLED" });
    await order(pie, { at: "2026-12-02T17:00:00Z", qty: 1, price: 2.5, status: "REFUNDED", method: "CASH" });

    const res = await summary("?from=2026-12-01&to=2026-12-02");
    expect(res.status).toBe(200);
    const data = res.body.data;

    expect(data.range.granularity).toBe("day");
    expect(data.kpis.current).toMatchObject({ revenue: 13.5, orders: 2, avgTicket: 6.75, cancelled: 1, cancellationRate: 25 });
    expect(data.sales).toEqual([
      { period: "2026-12-01", revenue: 7.5, orders: 1 },
      { period: "2026-12-02", revenue: 6, orders: 1 },
    ]);
    expect(data.topProducts.map((p: { name: string; quantity: number }) => [p.name, p.quantity])).toEqual([
      [pie.name, 3],
      [cafe.name, 1],
    ]);
    expect(data.bottomProducts[0].quantity).toBe(0);
    expect(data.byCategory).toEqual([{ category: "Postres", quantity: 4, revenue: 13.5 }]);
    expect(data.paymentMethods).toEqual([
      { method: "YAPE", orders: 1, revenue: 7.5 },
      { method: "CASH", orders: 1, revenue: 6 },
    ]);
    // 1 dic 2026 es martes (2) a las 23 h; 2 dic es miércoles (3) a las 10 h
    expect(data.peakHours).toEqual(
      expect.arrayContaining([
        { dow: 2, hour: 23, orders: 1 },
        { dow: 3, hour: 10, orders: 1 },
      ]),
    );
  });

  it("agrupa por mes en rangos largos y valida las fechas", async () => {
    const res = await summary("?from=2026-01-01&to=2026-12-31");
    expect(res.body.data.range.granularity).toBe("month");
    expect(res.body.data.sales).toHaveLength(12);
    expect((await summary("?from=2026-12-10&to=2026-12-01")).status).toBe(422);
    expect((await summary("?from=diciembre")).status).toBe(422);
    const tooLong = await summary("?from=2020-01-01&to=2026-12-01");
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.error.message).toMatch(/2 años/);
  });
});
