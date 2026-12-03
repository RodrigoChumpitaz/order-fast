import type { Express } from "express";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

// Levanta la API contra un MongoDB en memoria con réplica (las transacciones de pedidos la requieren).
// Cada archivo de test debe mockear "jose", "@vercel/functions" y "../../config/realtime" antes de llamarlo.
let replSet: MongoMemoryReplSet | undefined;

export async function startTestApp(envOverrides: Record<string, string> = {}): Promise<Express> {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGODB_URI: replSet.getUri("orderfast_test"),
    SUPABASE_URL: "http://supabase.test",
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    RATE_LIMIT_MAX: "10000",
    ORDER_CREATE_RATE_LIMIT_MAX: "10000",
    // Aunque el .env tenga un token real, las pruebas usan el proveedor simulado
    DECOLECTA_TOKEN: "",
    ...envOverrides,
  });

  const { app } = await import("../app");
  const { connectDB } = await import("../config/db");
  await connectDB();
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).createCollection()));
  return app;
}

export async function stopTestApp() {
  await mongoose.disconnect();
  await replSet?.stop();
}

export async function seedProduct(stock: number | null) {
  const { CategoryModel } = await import("../modules/categories/category.model");
  const { ProductModel } = await import("../modules/products/product.model");
  const category = await CategoryModel.findOneAndUpdate(
    { slug: "postres" },
    { name: "Postres", slug: "postres" },
    { upsert: true, new: true },
  );
  return ProductModel.create({ name: `Pie de limón ${Date.now()}`, price: 2.5, category: category._id, stock });
}

export const authHeader = (supabaseUserId: string) => ({ Authorization: `Bearer ${supabaseUserId}` });
