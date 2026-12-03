import express, { Router, type NextFunction, type Request, type Response } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware";
import { AppError } from "../../shared/errors/AppError";
import { validate } from "../../shared/middlewares/validate";
import { idParamSchema } from "../../shared/validation/common.schemas";
import * as imageController from "./image.controller";

const readImageBody = express.raw({ type: "image/*", limit: "1mb" });

function parseImageBody(req: Request, res: Response, next: NextFunction) {
  readImageBody(req, res, (error?: unknown) => {
    if ((error as { type?: string } | undefined)?.type === "entity.too.large") {
      return next(new AppError("La imagen supera el máximo de 1 MB.", 413));
    }
    next(error);
  });
}

export const imageRouter = Router();

imageRouter.get("/:id", validate(idParamSchema, "params"), imageController.getById);

imageRouter.post("/", requireAuth, requireRole("ADMIN"), parseImageBody, imageController.create);
