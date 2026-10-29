import type { Request, Response } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { ok } from "../../shared/utils/apiResponse";
import { actorFrom } from "../orders/order.controller";
import * as reviewService from "./review.service";

export const create = asyncHandler(async (req: Request, res: Response) => {
  const review = await reviewService.createReview(req.params.id, actorFrom(req), req.body);
  ok(res, { rating: review.rating, comment: review.comment, createdAt: review.createdAt }, "Gracias por tu calificación", 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page);
  const limit = Number(req.query.limit);
  const { reviews, total, average } = await reviewService.listReviews({ page, limit });
  ok(res, { reviews, average }, "OK", 200, { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
});
