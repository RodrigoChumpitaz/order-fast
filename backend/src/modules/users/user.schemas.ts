import { z } from "zod";
import { ROLES } from "./user.model";

export const updateRoleSchema = z.object({
  role: z.enum(ROLES),
});

export const updateMeSchema = z.object({
  name: z.string().trim().max(100).optional(),
  phone: z.string().regex(/^\d{0,9}$/, "El teléfono debe tener solo dígitos (máximo 9).").optional(),
});
