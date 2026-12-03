import type { Request, Response } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { ok } from "../../shared/utils/apiResponse";
import * as orderService from "./order.service";
import { findReviewByOrder } from "../reviews/review.service";
import type { OrderStatus } from "./order.state-machine";

export const ORDER_TOKEN_HEADER = "x-order-token";

export function actorFrom(req: Request): orderService.OrderActor {
  return { user: req.user, guestToken: req.get(ORDER_TOKEN_HEADER) || undefined };
}

export const create = asyncHandler(async (req: Request, res: Response) => {
  const { order, guestAccessToken } = await orderService.createOrder(req.body, req.user);
  res.set("Cache-Control", "no-store");
  ok(res, { ...orderService.toTrackingView(order), guestAccessToken }, "Pedido creado", 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  // Respaldo de la tarea programada: el panel del personal nunca muestra pedidos ya vencidos
  await orderService.expireStaleOrders();
  const { orders, total, page, limit } = await orderService.listOrders({
    status: req.query.status as OrderStatus | undefined,
    page: req.query.page ? Number(req.query.page) : undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });
  ok(res, orders, "OK", 200, { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

export const listMine = asyncHandler(async (req: Request, res: Response) => {
  const { orders, total, page, limit } = await orderService.listMyOrders(req.user!._id, {
    page: req.query.page ? Number(req.query.page) : undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });
  res.set("Cache-Control", "no-store");
  ok(res, orders, "OK", 200, { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

export const waitEstimate = asyncHandler(async (_req: Request, res: Response) => {
  const estimate = await orderService.getWaitEstimate();
  ok(res, estimate);
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.getOrderById(req.params.id, actorFrom(req));
  const review = await findReviewByOrder(order._id);
  res.set("Cache-Control", "no-store");
  const view = orderService.presentOrder(order, req.user);
  ok(res, { ...("toJSON" in view ? view.toJSON() : view), review });
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.updateOrderStatus(
    req.params.id,
    req.body.action,
    actorFrom(req),
    req.body.comment,
    req.body.paymentMethod,
  );
  res.set("Cache-Control", "no-store");
  ok(res, orderService.presentOrder(order, req.user), "Estado del pedido actualizado");
});
