import type { Express } from "express";
import request from "supertest";
import { authHeader as auth, seedProduct, startTestApp, stopTestApp } from "../../test/testApp";

// El token de Supabase se reemplaza por el propio supabaseUserId para no depender del JWKS remoto
jest.mock("jose", () => ({
  createRemoteJWKSet: jest.fn(() => ({})),
  jwtVerify: jest.fn(async (token: string) => ({ payload: { sub: token, email: `${token}@test.local` } })),
}));
jest.mock("@vercel/functions", () => ({ waitUntil: jest.fn() }));
jest.mock("../../config/realtime", () => ({ broadcastRealtimeEvent: jest.fn(async () => {}) }));

jest.setTimeout(60_000);

let app: Express;
let ProductModel: typeof import("../products/product.model").ProductModel;
let UserModel: typeof import("../users/user.model").UserModel;
let OrderModel: typeof import("./order.model").OrderModel;
let productId: string;

const STOCK = 10;

beforeAll(async () => {
  app = await startTestApp();
  ({ ProductModel } = await import("../products/product.model"));
  ({ UserModel } = await import("../users/user.model"));
  ({ OrderModel } = await import("./order.model"));

  productId = (await seedProduct(STOCK)).id;
  await UserModel.create([
    { supabaseUserId: "staff-1", email: "staff@test.local", role: "STAFF" },
    { supabaseUserId: "admin-1", email: "admin@test.local", role: "ADMIN" },
  ]);
});

afterAll(stopTestApp);

beforeEach(async () => {
  await OrderModel.deleteMany({});
  await ProductModel.updateOne({ _id: productId }, { stock: STOCK });
});

async function currentStock() {
  return (await ProductModel.findById(productId))!.stock;
}

async function createGuestOrder() {
  const res = await request(app)
    .post("/api/v1/orders")
    .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 2 }], guestName: "Ana", guestPhone: "999888777" });
  expect(res.status).toBe(201);
  return { id: res.body.data._id as string, token: res.body.data.guestAccessToken as string, body: res.body.data };
}

async function createCustomerOrder(user: string) {
  const res = await request(app)
    .post("/api/v1/orders")
    .set(auth(user))
    .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 2 }] });
  expect(res.status).toBe(201);
  return res.body.data._id as string;
}

function cancel(id: string, headers: Record<string, string> = {}) {
  return request(app).patch(`/api/v1/orders/${id}/status`).set(headers).send({ action: "cancel" });
}

describe("Consulta de pedidos (H01)", () => {
  it("entrega una credencial al invitado y no expone datos internos al crear", async () => {
    const { token, body } = await createGuestOrder();
    expect(token).toEqual(expect.any(String));
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(body).not.toHaveProperty("guestAccessTokenHash");
    expect(body).not.toHaveProperty("guestPhone");
    expect(body).not.toHaveProperty("customer");

    const stored = await OrderModel.findById(body._id).select("+guestAccessTokenHash").lean();
    expect(stored!.guestAccessTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored!.guestAccessTokenHash).not.toBe(token);
  });

  it("rechaza el enlace sin credencial (p. ej. ventana de incógnito)", async () => {
    const { id } = await createGuestOrder();
    const res = await request(app).get(`/api/v1/orders/${id}`);
    expect(res.status).toBe(404);
    expect(res.body.data).toBeUndefined();
  });

  it("rechaza una credencial incorrecta", async () => {
    const { id } = await createGuestOrder();
    const { token: otherToken } = await createGuestOrder();
    const res = await request(app).get(`/api/v1/orders/${id}`).set("X-Order-Token", otherToken);
    expect(res.status).toBe(404);
  });

  it("permite al invitado con su credencial ver una vista mínima sin caché", async () => {
    const { id, token } = await createGuestOrder();
    const res = await request(app).get(`/api/v1/orders/${id}`).set("X-Order-Token", token);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.data).toMatchObject({ _id: id, status: "PENDING", total: 5 });
    expect(res.body.data).not.toHaveProperty("customer");
    expect(res.body.data).not.toHaveProperty("guestPhone");
    expect(res.body.data.statusHistory[0]).not.toHaveProperty("updatedBy");
  });

  it("no permite a otro cliente autenticado ver un pedido de invitado", async () => {
    const { id } = await createGuestOrder();
    const res = await request(app).get(`/api/v1/orders/${id}`).set(auth("customer-b"));
    expect(res.status).toBe(404);
  });

  it("permite al dueño ver su pedido y se lo niega a otro cliente", async () => {
    const id = await createCustomerOrder("customer-a");
    expect((await request(app).get(`/api/v1/orders/${id}`).set(auth("customer-a"))).status).toBe(200);
    expect((await request(app).get(`/api/v1/orders/${id}`).set(auth("customer-b"))).status).toBe(404);
  });

  it("permite al personal ver el pedido completo sin el hash de la credencial", async () => {
    const { id } = await createGuestOrder();
    const res = await request(app).get(`/api/v1/orders/${id}`).set(auth("staff-1"));
    expect(res.status).toBe(200);
    expect(res.body.data.guestPhone).toBe("999888777");
    expect(res.body.data).not.toHaveProperty("guestAccessTokenHash");
  });

  it("no da acceso a pedidos antiguos que no tienen credencial", async () => {
    const { id } = await createGuestOrder();
    await OrderModel.updateOne({ _id: id }, { guestAccessTokenHash: null });
    const res = await request(app).get(`/api/v1/orders/${id}`).set("X-Order-Token", "cualquier-valor");
    expect(res.status).toBe(404);
  });
});

describe("Mis pedidos", () => {
  const mine = (user: string, query = "") => request(app).get(`/api/v1/orders/me${query}`).set(auth(user));

  it("exige sesión y devuelve solo los pedidos propios, del más reciente al más antiguo", async () => {
    await request(app).get("/api/v1/orders/me").expect(401);
    const first = await createCustomerOrder("customer-a");
    const second = await createCustomerOrder("customer-a");
    await createCustomerOrder("customer-b");
    await createGuestOrder();

    const res = await mine("customer-a").expect(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.data.map((order: { _id: string }) => order._id)).toEqual([second, first]);
    expect(res.body.data[0]).not.toHaveProperty("customer");
    expect(res.body.data[0].statusHistory[0]).not.toHaveProperty("updatedBy");
    expect((await mine("customer-c").expect(200)).body.data).toEqual([]);
  });

  it("pagina los resultados", async () => {
    const first = await createCustomerOrder("customer-a");
    await createCustomerOrder("customer-a");
    const res = await mine("customer-a", "?page=2&limit=1").expect(200);
    expect(res.body.data.map((order: { _id: string }) => order._id)).toEqual([first]);
    expect(res.body.meta).toMatchObject({ page: 2, limit: 1, total: 2, totalPages: 2 });
    await mine("customer-a", "?limit=500").expect(422);
  });
});

describe("Cancelación de pedidos (H02)", () => {
  it("rechaza la cancelación ajena sin cambiar estado ni stock", async () => {
    const { id } = await createGuestOrder();
    expect(await currentStock()).toBe(STOCK - 2);

    expect((await cancel(id)).status).toBe(404);
    expect((await cancel(id, { "X-Order-Token": "falso" })).status).toBe(404);
    expect((await cancel(id, auth("customer-b"))).status).toBe(404);

    expect((await OrderModel.findById(id))!.status).toBe("PENDING");
    expect(await currentStock()).toBe(STOCK - 2);
  });

  it("permite al invitado con credencial cancelar y registra al actor", async () => {
    const { id, token } = await createGuestOrder();
    const res = await cancel(id, { "X-Order-Token": token });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("CANCELLED");
    expect(await currentStock()).toBe(STOCK);

    const order = await OrderModel.findById(id);
    expect(order!.statusHistory.at(-1)).toMatchObject({ status: "CANCELLED", actorType: "GUEST" });
  });

  it("una cancelación repetida no devuelve el stock dos veces", async () => {
    const { id, token } = await createGuestOrder();
    expect((await cancel(id, { "X-Order-Token": token })).status).toBe(200);
    expect((await cancel(id, { "X-Order-Token": token })).status).toBe(422);
    expect(await currentStock()).toBe(STOCK);
  });

  it("cancelaciones simultáneas producen un solo cambio efectivo", async () => {
    const { id, token } = await createGuestOrder();
    const results = await Promise.all([cancel(id, { "X-Order-Token": token }), cancel(id, auth("staff-1"))]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await currentStock()).toBe(STOCK);
  });

  it("el invitado no puede cancelar cuando el pedido ya fue confirmado", async () => {
    const { id, token } = await createGuestOrder();
    await request(app).patch(`/api/v1/orders/${id}/status`).set(auth("staff-1")).send({ action: "confirm", paymentMethod: "CASH" }).expect(200);
    expect((await cancel(id, { "X-Order-Token": token })).status).toBe(422);
    expect(await currentStock()).toBe(STOCK - 2);
  });

  it("el dueño autenticado cancela su pedido y otro cliente no", async () => {
    const id = await createCustomerOrder("customer-a");
    expect((await cancel(id, auth("customer-b"))).status).toBe(404);
    const res = await cancel(id, auth("customer-a"));
    expect(res.status).toBe(200);
    expect(res.body.data).not.toHaveProperty("customer");
  });
});

describe("Cambios de estado por rol", () => {
  it("un invitado no puede confirmar pedidos", async () => {
    const { id, token } = await createGuestOrder();
    const res = await request(app)
      .patch(`/api/v1/orders/${id}/status`)
      .set("X-Order-Token", token)
      .send({ action: "confirm", paymentMethod: "CASH" });
    expect(res.status).toBe(403);
  });

  it("el reembolso queda restringido a ADMIN", async () => {
    const { id } = await createGuestOrder();
    await request(app)
      .patch(`/api/v1/orders/${id}/status`)
      .set(auth("staff-1"))
      .send({ action: "confirm", paymentMethod: "CASH" })
      .expect(200);
    await cancel(id, auth("staff-1")).expect(200);
    const asStaff = await request(app).patch(`/api/v1/orders/${id}/status`).set(auth("staff-1")).send({ action: "refund" });
    expect(asStaff.status).toBe(403);
    const asAdmin = await request(app).patch(`/api/v1/orders/${id}/status`).set(auth("admin-1")).send({ action: "refund" });
    expect(asAdmin.status).toBe(200);
  });

  it("no se puede reembolsar un pedido cancelado antes de cobrarse", async () => {
    const { id } = await createGuestOrder();
    await cancel(id, auth("staff-1")).expect(200);
    const res = await request(app).patch(`/api/v1/orders/${id}/status`).set(auth("admin-1")).send({ action: "refund" });
    expect(res.status).toBe(422);
    expect((await OrderModel.findById(id))!.status).toBe("CANCELLED");
  });
});
