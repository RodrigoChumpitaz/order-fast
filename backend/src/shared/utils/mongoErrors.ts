interface DuplicateKeyError {
  code: number;
  keyPattern?: Record<string, unknown>;
}

export function isDuplicateKeyError(error: unknown): error is DuplicateKeyError {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === 11000;
}

export function duplicateKeyField(error: DuplicateKeyError): string {
  return error.keyPattern ? Object.keys(error.keyPattern)[0] ?? "valor" : "valor";
}

// Dos transacciones modificaron el mismo documento a la vez (p. ej. cancelaciones simultáneas)
export function isWriteConflictError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, errorLabels } = error as { code?: unknown; errorLabels?: unknown };
  return code === 112 || (Array.isArray(errorLabels) && errorLabels.includes("TransientTransactionError"));
}
