import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().min(1),
  order: z.number().int().min(0).optional(),
  imageUrl: z.string().optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  order: z.number().int().min(0).optional(),
  imageUrl: z.string().optional(),
  isActive: z.boolean().optional(),
});
