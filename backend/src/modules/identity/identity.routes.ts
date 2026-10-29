import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { validate } from "../../shared/middlewares/validate";
import { dniLookupRateLimit } from "../../shared/middlewares/rateLimit";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { ok } from "../../shared/utils/apiResponse";
import { lookupDni } from "./identity.service";

export const identityRouter = Router();

const dniParamSchema = z.object({
  dni: z.string().regex(/^\d{8}$/, "El DNI debe tener 8 dígitos."),
});

identityRouter.get(
  "/dni/:dni",
  dniLookupRateLimit,
  validate(dniParamSchema, "params"),
  asyncHandler(async (req: Request, res: Response) => {
    const record = await lookupDni(req.params.dni);
    res.set("Cache-Control", "no-store");
    ok(res, record);
  }),
);
