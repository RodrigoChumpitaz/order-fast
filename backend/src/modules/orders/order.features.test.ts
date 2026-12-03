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
let productId: string;
let OrderModel: typeof import("./order.model").OrderModel;
let ReviewModel: typeof import("../reviews/review.model").ReviewModel;
let UserModel: typeof import("../users/user.model").UserModel;

beforeAll(async () => {
  app = await startTestApp();
  ({ OrderModel } = await import("./order.model"));
  ({ ReviewModel } = await import("../reviews/review.model"));
  ({ UserModel } = await import("../users/user.model"));
  productId = (await seedProduct(null)).id;
  await UserModel.create([
    { supabaseUserId: "staff-1", email: "staff@test.local", role: "STAFF" },
    { supabaseUserId: "admin-1", email: "admin@test.local", role: "ADMIN" },
  ]);
});

afterAll(stopTestApp);

beforeEach(async () => {
  await Promise.all([OrderModel.deleteMany({}), ReviewModel.deleteMany({})]);
});

async function createGuestOrder() {
  const res = await request(app)
    .post("/api/v1/orders")
    .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 1 }], guestName: "Ana" });
  return { id: res.body.data._id as string, token: res.body.data.guestAccessToken as string };
}

function transition(id: string, action: string, extra: Record<string, unknown> = {}) {
  return request(app).patch(`/api/v1/orders/${id}/status`).set(auth("staff-1")).send({ action, ...extra });
}

async function deliver(id: string) {
  await transition(id, "confirm", { paymentMethod: "YAPE" }).expect(200);
  for (const action of ["prepare", "markReady", "deliver"]) await transition(id, action).expect(200);
}

describe("Producto agotado", () => {
  const setAvailability = (user: string, isAvailable: boolean) =>
    request(app).patch(`/api/v1/products/${productId}/availability`).set(auth(user)).send({ isAvailable });
  const order = () =>
    request(app)
      .post("/api/v1/orders")
      .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 1 }], guestName: "Ana" });

  it("el personal lo marca y deja de poder pedirse hasta que vuelve a estar disponible", async () => {
    await setAvailability("customer-a", false).expect(403);
    await setAvailability("staff-1", false).expect(200);
    try {
      expect((await order()).status).toBe(422);
    } finally {
      await setAvailability("admin-1", true).expect(200);
    }
    await order().expect(201);
  });
});

describe("Registro del método de pago (RF18)", () => {
  it("exige el método de pago al confirmar", async () => {
    const { id } = await createGuestOrder();
    const res = await transition(id, "confirm");
    expect(res.status).toBe(422);
    expect((await OrderModel.findById(id))!.status).toBe("PENDING");
  });

  it("rechaza métodos de pago desconocidos", async () => {
    const { id } = await createGuestOrder();
    expect((await transition(id, "confirm", { paymentMethod: "BITCOIN" })).status).toBe(422);
  });

  it("registra método, fecha y responsable al confirmar", async () => {
    const { id, token } = await createGuestOrder();
    await transition(id, "confirm", { paymentMethod: "YAPE" }).expect(200);

    const order = await OrderModel.findById(id);
    const staff = await UserModel.findOne({ supabaseUserId: "staff-1" });
    expect(order!.payment).toMatchObject({ method: "YAPE", registeredBy: staff!._id });
    expect(order!.payment!.registeredAt).toBeInstanceOf(Date);

    const tracking = await request(app).get(`/api/v1/orders/${id}`).set("X-Order-Token", token);
    expect(tracking.body.data.paymentMethod).toBe("YAPE");
  });
});

describe("Reseñas y calificación (RF20)", () => {
  function review(id: string, headers: Record<string, string>, body: Record<string, unknown> = { rating: 5 }) {
    return request(app).post(`/api/v1/orders/${id}/review`).set(headers).send(body);
  }

  it("no permite calificar un pedido que aún no fue entregado", async () => {
    const { id, token } = await createGuestOrder();
    expect((await review(id, { "X-Order-Token": token })).status).toBe(422);
  });

  it("el invitado con credencial califica una sola vez su pedido entregado", async () => {
    const { id, token } = await createGuestOrder();
    await deliver(id);

    const res = await review(id, { "X-Order-Token": token }, { rating: 4, comment: "Muy rico" });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ rating: 4, comment: "Muy rico" });
    expect((await review(id, { "X-Order-Token": token })).status).toBe(422);

    const tracking = await request(app).get(`/api/v1/orders/${id}`).set("X-Order-Token", token);
    expect(tracking.body.data.review).toMatchObject({ rating: 4, comment: "Muy rico" });
  });

  it("nadie más puede calificar el pedido, ni siquiera el personal", async () => {
    const { id } = await createGuestOrder();
    await deliver(id);
    expect((await review(id, {})).status).toBe(404);
    expect((await review(id, auth("customer-b"))).status).toBe(404);
    expect((await review(id, auth("staff-1"))).status).toBe(404);
    expect(await ReviewModel.countDocuments()).toBe(0);
  });

  it("el cliente dueño califica su pedido", async () => {
    const created = await request(app)
      .post("/api/v1/orders")
      .set(auth("customer-a"))
      .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 1 }] });
    const id = created.body.data._id;
    await deliver(id);
    expect((await review(id, auth("customer-a"), { rating: 5 })).status).toBe(201);
  });

  it("valida la calificación entre 1 y 5", async () => {
    const { id, token } = await createGuestOrder();
    await deliver(id);
    expect((await review(id, { "X-Order-Token": token }, { rating: 6 })).status).toBe(422);
    expect((await review(id, { "X-Order-Token": token }, { rating: 0 })).status).toBe(422);
  });

  it("el personal ve las reseñas con el promedio; un cliente no", async () => {
    const first = await createGuestOrder();
    const second = await createGuestOrder();
    await deliver(first.id);
    await deliver(second.id);
    await review(first.id, { "X-Order-Token": first.token }, { rating: 5 });
    await review(second.id, { "X-Order-Token": second.token }, { rating: 4 });

    const res = await request(app).get("/api/v1/reviews").set(auth("staff-1"));
    expect(res.status).toBe(200);
    expect(res.body.data.average).toBe(4.5);
    expect(res.body.data.reviews).toHaveLength(2);
    expect((await request(app).get("/api/v1/reviews").set(auth("customer-a"))).status).toBe(403);
  });
});

describe("Puntos y cupones al cancelar o reembolsar", () => {
  const customer = auth("customer-puntos");

  async function seedCoupon() {
    const { CouponTemplateModel } = await import("../loyalty/couponTemplate.model");
    const { CouponModel } = await import("../loyalty/coupon.model");
    await request(app).get("/api/v1/users/me").set(customer).expect(200);
    const user = await UserModel.findOne({ supabaseUserId: "customer-puntos" });
    const template = await CouponTemplateModel.create({
      name: "10%",
      pointsCost: 5,
      discountType: "PERCENTAGE",
      discountValue: 10,
    });
    const coupon = await CouponModel.create({
      customer: user!._id,
      template: template._id,
      uniqueCode: `C${Date.now()}`,
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    return { user: user!, template, coupon, CouponModel };
  }

  async function createOrder(body: Record<string, unknown> = {}) {
    const res = await request(app)
      .post("/api/v1/orders")
      .set(customer)
      .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 4 }], ...body })
      .expect(201);
    return res.body.data._id as string;
  }

  it("devuelve el cupón al cancelar y permite volver a usarlo", async () => {
    const { coupon, CouponModel } = await seedCoupon();
    const id = await createOrder({ couponCode: coupon.uniqueCode });
    expect((await CouponModel.findById(coupon._id))!.status).toBe("USED");

    await request(app).patch(`/api/v1/orders/${id}/status`).set(customer).send({ action: "cancel" }).expect(200);
    expect(await CouponModel.findById(coupon._id)).toMatchObject({ status: "AVAILABLE", usedAt: null, usedInOrder: null });

    const second = await createOrder({ couponCode: coupon.uniqueCode });
    await deliver(second);
    await request(app).patch(`/api/v1/orders/${second}/status`).set(auth("admin-1")).send({ action: "refund" }).expect(200);
    expect((await CouponModel.findById(coupon._id))!.status).toBe("USED");
  });

  it("reembolsa aunque el cliente haya gastado los puntos, sin dejar saldo negativo", async () => {
    const { user, template } = await seedCoupon();
    const { getMyPointsBalance } = await import("../loyalty/loyalty.service");
    const refund = (id: string) =>
      request(app).patch(`/api/v1/orders/${id}/status`).set(auth("admin-1")).send({ action: "refund" }).expect(200);
    const before = await getMyPointsBalance(user._id);
    expect(before).toBe(0);

    const id = await createOrder(); // S/ 10 = 10 puntos
    await deliver(id);
    expect(await getMyPointsBalance(user._id)).toBe(10);
    const redeem = () =>
      request(app).post("/api/v1/loyalty/coupons/redeem").set(customer).send({ templateId: template.id }).expect(201);
    await redeem();
    await refund(id); // ganó 10, le quedan 5
    expect(await getMyPointsBalance(user._id)).toBe(0);

    const other = await createOrder();
    await deliver(other);
    await redeem();
    await redeem();
    await refund(other); // no le queda ninguno
    expect(await getMyPointsBalance(user._id)).toBe(0);
    expect((await OrderModel.findById(other))!.status).toBe("REFUNDED");
  });
});

describe("Recrear lo eliminado", () => {
  const send = (method: "post" | "delete", url: string, body = {}) =>
    request(app)[method](`/api/v1${url}`).set(auth("admin-1")).send(body);

  it("crear una categoría eliminada la recupera con su foto; una activa sigue siendo duplicada", async () => {
    const created = await send("post", "/categories", { name: "Licores", order: 2, imageUrl: "https://x.test/a.jpg" });
    await send("post", "/categories", { name: "Licores" }).expect(409);
    await send("delete", `/categories/${created.body.data._id}`).expect(200);

    const again = await send("post", "/categories", { name: "Licores", order: 7, imageUrl: "" }).expect(201);
    expect(again.body.data).toMatchObject({
      _id: created.body.data._id,
      order: 7,
      imageUrl: "https://x.test/a.jpg",
      isActive: true,
    });
  });

  it("crear una mesa eliminada la recupera con el mismo QR", async () => {
    const created = await send("post", "/tables", { number: 50, capacity: 2 }).expect(201);
    await send("post", "/tables", { number: 50 }).expect(409);
    await send("delete", `/tables/${created.body.data._id}`).expect(200);

    const again = await send("post", "/tables", { number: 50, capacity: 6 }).expect(201);
    expect(again.body.data).toMatchObject({ _id: created.body.data._id, capacity: 6, isActive: true });
  });
});

describe("Consulta de DNI (RF12, proveedor simulado)", () => {
  it("autocompleta los datos de un DNI existente", async () => {
    const res = await request(app).get("/api/v1/identity/dni/12345678");
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ dni: "12345678", fullName: "MARÍA ELENA QUISPE HUAMÁN" });
  });

  it("valida el formato del DNI", async () => {
    expect((await request(app).get("/api/v1/identity/dni/1234")).status).toBe(422);
    expect((await request(app).get("/api/v1/identity/dni/abcdefgh")).status).toBe(422);
  });

  it("responde 404 si el DNI no existe y 502 si el proveedor falla", async () => {
    expect((await request(app).get("/api/v1/identity/dni/11111111")).status).toBe(404);
    const failure = await request(app).get("/api/v1/identity/dni/99999999");
    expect(failure.status).toBe(502);
    expect(failure.body.error.message).toMatch(/no está disponible/);
  });
});

describe("Usuarios y roles", () => {
  it("el cliente actualiza su propio nombre", async () => {
    const res = await request(app).patch("/api/v1/users/me").set(auth("customer-a")).send({ name: "María Quispe" });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("María Quispe");
  });

  it("el admin cambia el rol de otro usuario pero no el suyo", async () => {
    const customer = await UserModel.findOneAndUpdate(
      { supabaseUserId: "customer-c" },
      { email: "c@test.local", role: "CUSTOMER" },
      { upsert: true, new: true },
    );
    const admin = await UserModel.findOne({ supabaseUserId: "admin-1" });

    const promote = await request(app).patch(`/api/v1/users/${customer!.id}/role`).set(auth("admin-1")).send({ role: "STAFF" });
    expect(promote.status).toBe(200);
    expect(promote.body.data.role).toBe("STAFF");

    const self = await request(app).patch(`/api/v1/users/${admin!.id}/role`).set(auth("admin-1")).send({ role: "CUSTOMER" });
    expect(self.status).toBe(422);
    expect((await UserModel.findById(admin!.id))!.role).toBe("ADMIN");
  });

  it("el personal no puede cambiar roles", async () => {
    const admin = await UserModel.findOne({ supabaseUserId: "admin-1" });
    const res = await request(app).patch(`/api/v1/users/${admin!.id}/role`).set(auth("staff-1")).send({ role: "CUSTOMER" });
    expect(res.status).toBe(403);
  });
});
