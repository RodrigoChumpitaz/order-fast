import type { Express } from "express";
import request from "supertest";
import { authHeader as auth, seedProduct, startTestApp, stopTestApp } from "../../test/testApp";

jest.mock("jose", () => ({
  createRemoteJWKSet: jest.fn(() => ({})),
  jwtVerify: jest.fn(async (token: string) => ({ payload: { sub: token, email: `${token}@test.local` } })),
}));
jest.mock("@vercel/functions", () => ({ waitUntil: jest.fn() }));
jest.mock("../../config/realtime", () => ({ broadcastRealtimeEvent: jest.fn(async () => {}) }));

jest.setTimeout(120_000);

// Pedidos y canjes que llegan "al mismo instante": se lanzan todos juntos con Promise.all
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

async function customerUser(id: string) {
  await request(app).get("/api/v1/users/me").set(auth(id)).expect(200);
  const { UserModel } = await import("../users/user.model");
  return (await UserModel.findOne({ supabaseUserId: id }))!;
}

async function template(pointsCost: number) {
  const { CouponTemplateModel } = await import("../loyalty/couponTemplate.model");
  return CouponTemplateModel.create({ name: "Navidad", pointsCost, discountType: "PERCENTAGE", discountValue: 15 });
}

const statusCount = (statuses: number[], code: number) => statuses.filter((s) => s === code).length;

describe("Solicitudes simultáneas", () => {
  it("dos canjes al mismo instante no gastan los mismos puntos", async () => {
    const user = await customerUser("cliente-canje");
    const loyalty = await import("../loyalty/loyalty.service");
    const { CouponModel } = await import("../loyalty/coupon.model");
    await loyalty.adjustPoints(user._id, 30, "Saldo inicial");
    const reward = await template(20);

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app).post("/api/v1/loyalty/coupons/redeem").set(auth("cliente-canje")).send({ templateId: reward.id }),
      ),
    );
    const statuses = responses.map((r) => r.status);

    expect(statusCount(statuses, 201)).toBe(1);
    expect(statusCount(statuses, 422)).toBe(9);
    expect(await loyalty.getMyPointsBalance(user._id)).toBe(10);
    expect(await CouponModel.countDocuments({ customer: user._id })).toBe(1);
    // El historial cuadra con el saldo
    const [last] = await loyalty.getMyPointsHistory(user._id);
    expect(last.resultingBalance).toBe(10);
  });

  it("un cupón solo se aplica a un pedido aunque lleguen varios a la vez", async () => {
    const user = await customerUser("cliente-cupon");
    const { CouponModel } = await import("../loyalty/coupon.model");
    const { OrderModel } = await import("./order.model");
    const reward = await template(5);
    const coupon = await CouponModel.create({
      customer: user._id,
      template: reward._id,
      uniqueCode: "NAVIDAD0001",
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    const product = await seedProduct(null);

    const responses = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app)
          .post("/api/v1/orders")
          .set(auth("cliente-cupon"))
          .send({ type: "TAKEAWAY", items: [{ product: product.id, quantity: 1 }], couponCode: "NAVIDAD0001" }),
      ),
    );
    const statuses = responses.map((r) => r.status);

    expect(statusCount(statuses, 201)).toBe(1);
    expect(statusCount(statuses, 422)).toBe(7);
    expect(await OrderModel.countDocuments({ appliedCoupon: coupon._id })).toBe(1);
    const winner = responses.find((r) => r.status === 201)!.body.data._id;
    expect(await CouponModel.findById(coupon._id)).toMatchObject({ status: "USED" });
    expect(String((await CouponModel.findById(coupon._id))!.usedInOrder)).toBe(winner);
  });

  it("10 pedidos a la vez de un producto con stock suficiente entran todos", async () => {
    const product = await seedProduct(100);
    const { ProductModel } = await import("../products/product.model");

    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        request(app)
          .post("/api/v1/orders")
          .send({ type: "TAKEAWAY", items: [{ product: product.id, quantity: 1 }], guestName: `Cliente ${i}`, guestPhone: "999888777" }),
      ),
    );

    expect(responses.map((r) => r.status)).toEqual(Array(10).fill(201));
    expect((await ProductModel.findById(product._id))!.stock).toBe(90);
  });

  it("con poco stock no se vende de más: entran exactamente los que alcanzan", async () => {
    const product = await seedProduct(4);
    const { ProductModel } = await import("../products/product.model");

    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        request(app)
          .post("/api/v1/orders")
          .send({ type: "TAKEAWAY", items: [{ product: product.id, quantity: 1 }], guestName: `Cliente ${i}`, guestPhone: "999888777" }),
      ),
    );
    const statuses = responses.map((r) => r.status);

    expect(statusCount(statuses, 201)).toBe(4);
    expect(statusCount(statuses, 422)).toBe(6);
    expect((await ProductModel.findById(product._id))!.stock).toBe(0);
  });

  it("dos entregas simultáneas del mismo cliente suman bien sus puntos", async () => {
    const user = await customerUser("cliente-entregas");
    const loyalty = await import("../loyalty/loyalty.service");
    const product = await seedProduct(null); // S/ 2.50 c/u
    const staff = auth("staff-1");

    const ids: string[] = [];
    for (let i = 0; i < 2; i++) {
      const res = await request(app)
        .post("/api/v1/orders")
        .set(auth("cliente-entregas"))
        .send({ type: "TAKEAWAY", items: [{ product: product.id, quantity: 4 }] }) // S/ 10 = 10 puntos
        .expect(201);
      ids.push(res.body.data._id);
    }
    const step = (id: string, body: Record<string, unknown>) =>
      request(app).patch(`/api/v1/orders/${id}/status`).set(staff).send(body).expect(200);
    for (const id of ids) {
      await step(id, { action: "confirm", paymentMethod: "CASH" });
      await step(id, { action: "prepare" });
      await step(id, { action: "markReady" });
    }

    await Promise.all(ids.map((id) => step(id, { action: "deliver" })));

    expect(await loyalty.getMyPointsBalance(user._id)).toBe(20);
  });
});
