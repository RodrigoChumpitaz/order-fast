import type { Request } from "express";
import mongoose from "mongoose";
import { rateLimit, type ClientRateLimitInfo, type Options, type Store } from "express-rate-limit";
import { env } from "../../config/env";
import { logger } from "../../config/logger";

interface RateLimitDoc {
  _id: string;
  hits: number;
  resetAt: Date;
}

const COLLECTION = "rate_limits";

// Contador compartido en MongoDB: en Vercel cada instancia serverless tiene su propia memoria,
// así que un store en memoria no limitaría nada entre instancias.
class MongoRateLimitStore implements Store {
  private windowMs = 60_000;
  private indexReady: Promise<unknown> | null = null;

  constructor(readonly prefix: string) {}

  private get collection() {
    return mongoose.connection.collection<RateLimitDoc>(COLLECTION);
  }

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    this.indexReady ??= this.collection
      .createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 })
      .catch((error) => logger.warn({ error }, "No se pudo crear el índice TTL de rate_limits"));
    await this.indexReady;

    const now = new Date();
    const windowActive = { $gt: ["$resetAt", now] };
    const doc = await this.collection.findOneAndUpdate(
      { _id: this.prefix + key },
      [
        {
          $set: {
            hits: { $cond: [windowActive, { $add: ["$hits", 1] }, 1] },
            resetAt: { $cond: [windowActive, "$resetAt", new Date(now.getTime() + this.windowMs)] },
          },
        },
      ],
      { upsert: true, returnDocument: "after" },
    );
    return { totalHits: doc?.hits ?? 1, resetTime: doc?.resetAt };
  }

  async decrement(key: string) {
    await this.collection.updateOne({ _id: this.prefix + key, hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }

  async resetKey(key: string) {
    await this.collection.deleteOne({ _id: this.prefix + key });
  }
}

const isStaff = (req: Request) => req.user?.role === "STAFF" || req.user?.role === "ADMIN";

const baseOptions = {
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  // Si MongoDB falla no se bloquea la API: se deja pasar la solicitud y se registra el error
  passOnStoreError: true,
  message: {
    success: false,
    error: { message: "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo." },
  },
  handler: (req: Request, res: import("express").Response, _next: unknown, options: Options) => {
    logger.warn({ ip: req.ip, path: req.originalUrl, userId: req.user?.id }, "Límite de solicitudes alcanzado");
    res.status(options.statusCode).json(options.message);
  },
} satisfies Partial<Options>;

// Límite general por IP para toda la API
export const apiRateLimit = rateLimit({
  ...baseOptions,
  limit: env.RATE_LIMIT_MAX,
  store: new MongoRateLimitStore("api:"),
});

// Límite estricto para la creación pública de pedidos. Se agrupa por usuario cuando hay sesión
// y el personal queda exento porque registra pedidos de varias mesas desde un mismo equipo.
export const createOrderRateLimit = rateLimit({
  ...baseOptions,
  limit: env.ORDER_CREATE_RATE_LIMIT_MAX,
  skip: isStaff,
  keyGenerator: (req) => (req.user ? `user:${req.user.id}` : `ip:${req.ip}`),
  store: new MongoRateLimitStore("order-create:"),
});

// La consulta de DNI devuelve datos personales: límite bajo para impedir enumerar documentos
export const dniLookupRateLimit = rateLimit({
  ...baseOptions,
  limit: env.DNI_LOOKUP_RATE_LIMIT_MAX,
  store: new MongoRateLimitStore("dni-lookup:"),
});
