import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware";
import { validate } from "../../shared/middlewares/validate";
import { listReviewsQuerySchema } from "./review.schemas";
import * as reviewController from "./review.controller";

export const reviewRouter = Router();

reviewRouter.get(
  "/",
  requireAuth,
  requireRole("STAFF", "ADMIN"),
  validate(listReviewsQuerySchema, "query"),
  reviewController.list,
);
