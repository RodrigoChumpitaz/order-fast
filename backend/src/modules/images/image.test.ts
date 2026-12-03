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

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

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

function upload(body: Buffer, user = "admin-1") {
  return request(app).post("/api/v1/images").set(auth(user)).set("Content-Type", "image/png").send(body);
}

function updateProduct(id: string, body: Record<string, unknown>) {
  return request(app).patch(`/api/v1/products/${id}`).set(auth("admin-1")).send(body);
}

describe("Imágenes", () => {
  it("sube una imagen y la sirve a otros orígenes", async () => {
    const created = await upload(PNG).expect(201);
    const res = await request(app).get(`/api/v1${created.body.data.url}`).expect(200);
    expect(res.headers["content-type"]).toBe("image/png");
    expect(res.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(Buffer.compare(res.body, PNG)).toBe(0);
  });

  it("solo permite subir al ADMIN", async () => {
    await request(app).post("/api/v1/images").set("Content-Type", "image/png").send(PNG).expect(401);
    await upload(PNG, "staff-1").expect(403);
  });

  it("rechaza archivos que no son imagen o superan 1 MB", async () => {
    await upload(Buffer.from("<script>alert(1)</script>")).expect(422);
    await request(app).post("/api/v1/images").set(auth("admin-1")).send({ a: 1 }).expect(422);
    await upload(Buffer.concat([PNG, Buffer.alloc(1024 * 1024)])).expect(413);
  });

  it("borra la imagen anterior al reemplazarla, salvo que otro producto la use", async () => {
    const [a, b] = [await seedProduct(null), await seedProduct(null)];
    const { url } = (await upload(PNG)).body.data;
    await updateProduct(a.id, { imageUrl: url }).expect(200);
    await updateProduct(b.id, { imageUrl: url }).expect(200);

    await updateProduct(a.id, { imageUrl: "" }).expect(200);
    await request(app).get(`/api/v1${url}`).expect(200);

    await updateProduct(b.id, { imageUrl: "" }).expect(200);
    await request(app).get(`/api/v1${url}`).expect(404);
  });
});

describe("Imagen de categoría", () => {
  it("se guarda al crear y se borra al cambiarla, salvo que un producto la use", async () => {
    const [first, second] = [(await upload(PNG)).body.data.url, (await upload(PNG)).body.data.url];
    const created = await request(app)
      .post("/api/v1/categories")
      .set(auth("admin-1"))
      .send({ name: "Helados", imageUrl: first })
      .expect(201);
    expect(created.body.data.imageUrl).toBe(first);

    const updateCategory = (body: Record<string, unknown>) =>
      request(app).patch(`/api/v1/categories/${created.body.data._id}`).set(auth("admin-1")).send(body).expect(200);

    expect((await updateCategory({ order: 3 })).body.data.imageUrl).toBe(first);
    await updateCategory({ imageUrl: second });
    await request(app).get(`/api/v1${first}`).expect(404);

    const product = await seedProduct(null);
    await updateProduct(product.id, { imageUrl: second }).expect(200);
    await updateProduct(product.id, { imageUrl: "" }).expect(200);
    await request(app).get(`/api/v1${second}`).expect(200);
    await updateProduct(product.id, { imageUrl: second }).expect(200);
    await updateCategory({ imageUrl: "" });
    await request(app).get(`/api/v1${second}`).expect(200);
  });
});

describe("Posición en la carta", () => {
  it("se puede asignar y quitar, y debe ser un entero desde 1", async () => {
    const product = await seedProduct(null);
    expect(product.order).toBeNull();
    expect((await updateProduct(product.id, { order: 1 }).expect(200)).body.data.order).toBe(1);
    expect((await updateProduct(product.id, { order: null }).expect(200)).body.data.order).toBeNull();
    await updateProduct(product.id, { order: 0 }).expect(422);
  });
});

describe("Precio anterior y promoción", () => {
  it("guarda el descuento y exige que el precio anterior sea mayor", async () => {
    const product = await seedProduct(null); // precio 2.5
    const res = await updateProduct(product.id, { compareAtPrice: 5, isPromo: true }).expect(200);
    expect(res.body.data).toMatchObject({ price: 2.5, compareAtPrice: 5, isPromo: true });

    await updateProduct(product.id, { compareAtPrice: 2 }).expect(422);
    await updateProduct(product.id, { price: 6 }).expect(422);
    await updateProduct(product.id, { price: 6, compareAtPrice: null }).expect(200);
  });
});
