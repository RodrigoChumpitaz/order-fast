import { timingSafeEqual } from "crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/AppError";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { ok } from "../../shared/utils/apiResponse";
import { expireStaleOrders } from "../orders/order.service";
import { retryFailedEvents } from "../orders/order.events";

export const maintenanceRouter = Router();

// Solo la tarea programada (GitHub Actions o Vercel Cron) conoce CRON_SECRET
function requireCronSecret(req: Request, _res: Response, next: NextFunction) {
  if (!env.CRON_SECRET) return next(new AppError("Mantenimiento no configurado", 503));

  const provided = Buffer.from(req.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return next(new AppError("No autenticado", 401));
  }
  next();
}

maintenanceRouter.post(
  "/run",
  requireCronSecret,
  asyncHandler(async (_req: Request, res: Response) => {
    const expiredOrders = await expireStaleOrders();
    const failedEvents = await retryFailedEvents();
    ok(res, { expiredOrders, failedEvents }, "Mantenimiento ejecutado");
  }),
);
