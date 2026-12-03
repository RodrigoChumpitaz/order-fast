import mongoose, { type ClientSession } from "mongoose";

/**
 * Ejecuta `work` dentro de una transacción. Si MongoDB la aborta por un conflicto pasajero (otra
 * transacción tocó el mismo documento a la vez), la reintenta desde el inicio. Por eso `work` debe
 * leer dentro de la sesión todo lo que decide y no depender de documentos cargados fuera de ella.
 * Los errores de negocio (stock insuficiente, cupón usado, etc.) no se reintentan: se relanzan tal cual.
 */
export async function runTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result as T;
  } finally {
    await session.endSession();
  }
}
