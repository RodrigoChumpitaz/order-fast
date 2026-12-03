import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  ALLOWED_ORIGINS: z
    .string()
    .default("")
    .transform((value) => value.split(",").map((origin) => origin.trim()).filter(Boolean)),

  MONGODB_URI: z.string().min(1, "Falta MONGODB_URI en el .env"),

  FRONTEND_URL: z.string().url().default("http://localhost:5173"),

  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  AVERAGE_PREP_MINUTES: z.coerce.number().min(0).default(5),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(10 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1500),
  ORDER_CREATE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  DNI_LOOKUP_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  // Vacío = consulta de DNI simulada
  DECOLECTA_TOKEN: z.string().trim().optional(),

  ORDER_PENDING_TIMEOUT_MINUTES: z.coerce.number().int().positive().default(30),
  CRON_SECRET: z.string().min(16).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Variables de entorno inválidas:", parsed.error.flatten().fieldErrors);
  throw new Error("Configuración de entorno inválida. Revisa tu archivo .env contra .env.example");
}

export const env = parsed.data;
