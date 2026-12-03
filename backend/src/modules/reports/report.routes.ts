import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware";
import { validate } from "../../shared/middlewares/validate";
import { summaryQuerySchema } from "./report.schemas";
import * as reportController from "./report.controller";

export const reportRouter = Router();

// Reportes de ventas: solo administradores
reportRouter.get("/summary", requireAuth, requireRole("ADMIN"), validate(summaryQuerySchema, "query"), reportController.summary);
