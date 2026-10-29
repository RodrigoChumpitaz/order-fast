const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Reintenta una tarea con espera exponencial (200 ms, 400 ms, ...) y relanza el último error
export async function withRetry<T>(task: () => Promise<T>, attempts = 3, baseDelayMs = 200): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) await sleep(baseDelayMs * 2 ** attempt);
    }
  }
  throw lastError;
}
