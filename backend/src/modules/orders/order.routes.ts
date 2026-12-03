import { Router } from "express";
import { optionalAuth, requireAuth, requireRole } from "../auth/auth.middleware";
import { validate } from "../../shared/middlewares/validate";
import { createOrderRateLimit } from "../../shared/middlewares/rateLimit";
import { idParamSchema } from "../../shared/validation/common.schemas";
import {
  createOrderSchema,
  listMyOrdersQuerySchema,
  listOrdersQuerySchema,
  updateOrderStatusSchema,
} from "./order.schemas";
import * as orderController from "./order.controller";
import { createReviewSchema } from "../reviews/review.schemas";
import * as reviewController from "../reviews/review.controller";

export const orderRouter = Router();

orderRouter.post("/", optionalAuth, createOrderRateLimit, validate(createOrderSchema), orderController.create);

orderRouter.get(
  "/",
  requireAuth,
  requireRole("STAFF", "ADMIN"),
  validate(listOrdersQuerySchema, "query"),
  orderController.list,
);

orderRouter.get("/wait-estimate", orderController.waitEstimate);

orderRouter.get("/me", requireAuth, validate(listMyOrdersQuerySchema, "query"), orderController.listMine);

orderRouter.get("/:id", optionalAuth, validate(idParamSchema, "params"), orderController.getById);

orderRouter.patch(
  "/:id/status",
  optionalAuth,
  validate(idParamSchema, "params"),
  validate(updateOrderStatusSchema),
  orderController.updateStatus,
);

orderRouter.post(
  "/:id/review",
  optionalAuth,
  validate(idParamSchema, "params"),
  validate(createReviewSchema),
  reviewController.create,
);
