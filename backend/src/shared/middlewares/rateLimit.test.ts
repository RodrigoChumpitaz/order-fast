import type { Express } from "express";
import mongoose from "mongoose";
import request from "supertest";
import { authHeader, seedProduct, startTestApp, stopTestApp } from "../../test/testApp";

jest.mock("jose", () => ({
  createRemoteJWKSet: jest.fn(() => ({})),
  jwtVerify: jest.fn(async (token: string) => ({ payload: { sub: token, email: `${token}@test.local` } })),
}));
jest.mock("@vercel/functions", () => ({ waitUntil: jest.fn() }));
jest.mock("../../config/realtime", () => ({ broadcastRealtimeEvent: jest.fn(async () => {}) }));

jest.setTimeout(60_000);

const WINDOW_MS = 1500;
const ORDER_LIMIT = 2;

let app: Express;
let productId: string;

beforeAll(async () => {
  app = await startTestApp({
    RATE_LIMIT_WINDOW_MS: String(WINDOW_MS),
    ORDER_CREATE_RATE_LIMIT_MAX: String(ORDER_LIMIT),
  });
  productId = (await seedProduct(null)).id;
  const { UserModel } = await import("../../modules/users/user.model");
  await UserModel.create({ supabaseUserId: "staff-1", email: "staff@test.local", role: "STAFF" });
});

afterAll(stopTestApp);

beforeEach(async () => {
  await mongoose.connection.collection("rate_limits").deleteMany({});
});

function createOrder(ip: string, headers: Record<string, string> = {}) {
  return request(app)
    .post("/api/v1/orders")
    .set("X-Forwarded-For", ip)
    .set(headers)
    .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 1 }], guestName: "Ana" });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Límite de creación de pedidos (H07)", () => {
  it("responde 429 al superar el umbral y se recupera al terminar la ventana", async () => {
    for (let i = 0; i < ORDER_LIMIT; i++) {
      expect((await createOrder("203.0.113.1")).status).toBe(201);
    }
    const blocked = await createOrder("203.0.113.1");
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toMatch(/Demasiadas solicitudes/);

    await sleep(WINDOW_MS + 200);
    expect((await createOrder("203.0.113.1")).status).toBe(201);
  });

  it("cuenta por IP: otra IP no queda bloqueada", async () => {
    for (let i = 0; i < ORDER_LIMIT; i++) await createOrder("203.0.113.2");
    expect((await createOrder("203.0.113.2")).status).toBe(429);
    expect((await createOrder("203.0.113.3")).status).toBe(201);
  });

  it("guarda el contador en MongoDB para compartirlo entre instancias serverless", async () => {
    await createOrder("203.0.113.4");
    const doc = await mongoose.connection.collection("rate_limits").findOne({ _id: "order-create:ip:203.0.113.4" as never });
    expect(doc).toMatchObject({ hits: 1 });
  });

  it("no limita al personal que registra pedidos en caja", async () => {
    for (let i = 0; i < ORDER_LIMIT + 2; i++) {
      expect((await createOrder("203.0.113.5", authHeader("staff-1"))).status).toBe(201);
    }
  });
});

describe("Máximos de entrada", () => {
  it("rechaza pedidos con demasiados productos o cantidades", async () => {
    const tooManyItems = Array.from({ length: 31 }, () => ({ product: productId, quantity: 1 }));
    const res1 = await request(app)
      .post("/api/v1/orders")
      .set(authHeader("staff-1"))
      .send({ type: "TAKEAWAY", items: tooManyItems, guestName: "Ana" });
    expect(res1.status).toBe(422);

    const res2 = await request(app)
      .post("/api/v1/orders")
      .set(authHeader("staff-1"))
      .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 51 }], guestName: "Ana" });
    expect(res2.status).toBe(422);
  });
});
