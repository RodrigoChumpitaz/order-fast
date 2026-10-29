import type { Express } from "express";
import mongoose from "mongoose";
import request from "supertest";
import { authHeader, seedProduct, startTestApp, stopTestApp } from "../../test/testApp";

jest.mock("jose", () => ({
  createRemoteJWKSet: jest.fn(() => ({})),
  jwtVerify: jest.fn(async (token: string) => ({ payload: { sub: token, email: `${token}@test.local` } })),
}));
// Se guardan las tareas diferidas para poder esperarlas en los tests
const backgroundTasks: Promise<unknown>[] = [];
jest.mock("@vercel/functions", () => ({ waitUntil: (task: Promise<unknown>) => backgroundTasks.push(task) }));
jest.mock("../../config/realtime", () => ({ broadcastRealtimeEvent: jest.fn(async () => {}) }));

jest.setTimeout(60_000);

const CRON_SECRET = "secreto-de-prueba-1234567890";
const STOCK = 10;

let app: Express;
let productId: string;
let ProductModel: typeof import("../products/product.model").ProductModel;
let OrderModel: typeof import("../orders/order.model").OrderModel;
let FailedEventModel: typeof import("../orders/failedEvent.model").FailedEventModel;
let NotificationModel: typeof import("../notifications/notification.model").NotificationModel;
let broadcastMock: jest.Mock;

beforeAll(async () => {
  app = await startTestApp({ CRON_SECRET, ORDER_PENDING_TIMEOUT_MINUTES: "30" });
  ({ ProductModel } = await import("../products/product.model"));
  ({ OrderModel } = await import("../orders/order.model"));
  ({ FailedEventModel } = await import("../orders/failedEvent.model"));
  ({ NotificationModel } = await import("../notifications/notification.model"));
  broadcastMock = (await import("../../config/realtime")).broadcastRealtimeEvent as jest.Mock;
  productId = (await seedProduct(STOCK)).id;
  const { UserModel } = await import("../users/user.model");
  await UserModel.create({ supabaseUserId: "staff-1", email: "staff@test.local", role: "STAFF" });
});

afterAll(stopTestApp);

beforeEach(async () => {
  await flushBackground();
  broadcastMock.mockReset().mockResolvedValue(undefined);
  await Promise.all([OrderModel.deleteMany({}), FailedEventModel.deleteMany({}), NotificationModel.deleteMany({})]);
  await ProductModel.updateOne({ _id: productId }, { stock: STOCK });
});

async function flushBackground() {
  await Promise.all(backgroundTasks.splice(0));
}

async function createOrder(headers: Record<string, string> = {}) {
  const res = await request(app)
    .post("/api/v1/orders")
    .set(headers)
    .send({ type: "TAKEAWAY", items: [{ product: productId, quantity: 3 }], guestName: "Ana" });
  expect(res.status).toBe(201);
  return res.body.data._id as string;
}

function runMaintenance(secret = CRON_SECRET) {
  return request(app).post("/api/v1/maintenance/run").set("Authorization", `Bearer ${secret}`);
}

async function stock() {
  return (await ProductModel.findById(productId))!.stock;
}

describe("Cancelación automática de pedidos vencidos (H06)", () => {
  it("asigna un vencimiento al crear el pedido", async () => {
    const id = await createOrder();
    const order = await OrderModel.findById(id);
    const minutes = (order!.expiresAt!.getTime() - order!.createdAt.getTime()) / 60_000;
    expect(Math.round(minutes)).toBe(30);
  });

  it("exige el secreto de la tarea programada", async () => {
    expect((await request(app).post("/api/v1/maintenance/run")).status).toBe(401);
    expect((await runMaintenance("otro-secreto-de-igual-largo!")).status).toBe(401);
  });

  it("cancela el pedido vencido una sola vez y devuelve exactamente su stock", async () => {
    const id = await createOrder();
    await OrderModel.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 1000) });
    expect(await stock()).toBe(STOCK - 3);

    const [first, second] = await Promise.all([runMaintenance(), runMaintenance()]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.data.expiredOrders.cancelled + second.body.data.expiredOrders.cancelled).toBe(1);
    expect((await runMaintenance()).body.data.expiredOrders.cancelled).toBe(0);

    const order = await OrderModel.findById(id);
    expect(order!.status).toBe("CANCELLED");
    expect(order!.statusHistory.at(-1)).toMatchObject({ status: "CANCELLED", actorType: "SYSTEM" });
    expect(order!.statusHistory).toHaveLength(2);
    expect(await stock()).toBe(STOCK);
  });

  it("no cancela pedidos dentro del plazo ni pedidos ya atendidos", async () => {
    const onTime = await createOrder();
    const confirmed = await createOrder();
    await request(app).patch(`/api/v1/orders/${confirmed}/status`).set(authHeader("staff-1")).send({ action: "confirm", paymentMethod: "CASH" }).expect(200);
    await OrderModel.updateOne({ _id: confirmed }, { expiresAt: new Date(Date.now() - 1000) });

    expect((await runMaintenance()).body.data.expiredOrders.cancelled).toBe(0);
    expect((await OrderModel.findById(onTime))!.status).toBe("PENDING");
    expect((await OrderModel.findById(confirmed))!.status).toBe("CONFIRMED");
    expect(await stock()).toBe(STOCK - 6);
  });

  it("también vence pedidos antiguos sin expiresAt usando su fecha de creación", async () => {
    const id = await createOrder();
    await OrderModel.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $set: { expiresAt: null, createdAt: new Date(Date.now() - 31 * 60_000) } },
    );
    expect((await runMaintenance()).body.data.expiredOrders.cancelled).toBe(1);
  });

  it("el listado del personal descarta los vencidos aunque la tarea no haya corrido", async () => {
    const id = await createOrder();
    await OrderModel.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 1000) });
    const res = await request(app).get("/api/v1/orders?status=PENDING").set(authHeader("staff-1"));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });
});

describe("Eventos fallidos (H08)", () => {
  it("registra el evento que falla tras los reintentos y lo recupera después", async () => {
    broadcastMock.mockRejectedValue(new Error("Realtime caído"));
    const id = await createOrder();
    await flushBackground();

    expect(broadcastMock).toHaveBeenCalledTimes(3);
    const failed = await FailedEventModel.findOne({ order: id });
    expect(failed).toMatchObject({ type: "REALTIME_BROADCAST", resolvedAt: null, lastError: "Realtime caído" });

    broadcastMock.mockReset().mockResolvedValue(undefined);
    const res = await runMaintenance();
    expect(res.body.data.failedEvents).toEqual({ pending: 1, delivered: 1 });
    expect((await FailedEventModel.findById(failed!._id))!.resolvedAt).not.toBeNull();
    expect((await runMaintenance()).body.data.failedEvents).toEqual({ pending: 0, delivered: 0 });
  });

  it("reintentar una notificación no la duplica ni vuelve a modificar el pedido", async () => {
    const id = await createOrder(authHeader("customer-a"));
    await flushBackground();
    await request(app).patch(`/api/v1/orders/${id}/status`).set(authHeader("staff-1")).send({ action: "confirm", paymentMethod: "CASH" }).expect(200);
    await flushBackground();

    const notification = await NotificationModel.findOne({ order: id });
    expect(notification).not.toBeNull();
    const historyBefore = (await OrderModel.findById(id))!.statusHistory.length;

    await FailedEventModel.create({
      type: "NOTIFICATION",
      order: id,
      payload: {
        notificationId: notification!._id.toString(),
        userId: notification!.user.toString(),
        title: notification!.title,
        message: notification!.message,
      },
    });
    expect((await runMaintenance()).body.data.failedEvents.delivered).toBe(1);

    expect(await NotificationModel.countDocuments({ order: id })).toBe(1);
    expect((await OrderModel.findById(id))!.statusHistory).toHaveLength(historyBefore);
  });
});
