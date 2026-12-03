import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { AppError, NotFoundError } from "../../shared/errors/AppError";
import { DecolectaDniProvider, MockDniProvider, type DniProvider, type DniRecord } from "./dni.provider";

const PROVIDER_TIMEOUT_MS = 5000;

let provider: DniProvider = env.DECOLECTA_TOKEN
  ? new DecolectaDniProvider(env.DECOLECTA_TOKEN, PROVIDER_TIMEOUT_MS)
  : new MockDniProvider();

export function setDniProvider(next: DniProvider) {
  provider = next;
}

function withTimeout<T>(task: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Tiempo de espera agotado")), ms);
    task.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

// RF12: la consulta se hace siempre desde el backend; el frontend nunca habla con el proveedor
export async function lookupDni(dni: string): Promise<DniRecord> {
  let record: DniRecord | null;
  try {
    record = await withTimeout(provider.lookup(dni), PROVIDER_TIMEOUT_MS);
  } catch (error) {
    logger.error({ err: error }, "Falló el proveedor de consulta de DNI");
    throw new AppError("El servicio de consulta de DNI no está disponible. Ingresa tus datos manualmente.", 502);
  }
  if (!record) throw new NotFoundError("No se encontraron datos para ese DNI.");
  return record;
}
