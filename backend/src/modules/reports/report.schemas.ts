import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usa el formato AAAA-MM-DD");

// Rango en fechas de Perú, ambos días incluidos. Sin fechas: últimos 30 días.
export const summaryQuerySchema = z
  .object({ from: isoDate.optional(), to: isoDate.optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: "'from' no puede ser posterior a 'to'", path: ["from"] });

export type SummaryQuery = z.infer<typeof summaryQuerySchema>;
