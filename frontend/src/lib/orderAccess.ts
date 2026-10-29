// Credenciales de seguimiento de pedidos de invitado. Viven solo en este navegador:
// el enlace /pedido/:id por sí solo no da acceso desde otro dispositivo o ventana de incógnito.
const STORAGE_KEY = "orderfast:order-tokens";
const MAX_STORED = 20;

export const ORDER_TOKEN_HEADER = "X-Order-Token";

function readAll(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function getOrderToken(orderId: string): string | undefined {
  return readAll()[orderId];
}

export function saveOrderToken(orderId: string, token: string) {
  const entries = Object.entries(readAll()).filter(([id]) => id !== orderId);
  entries.push([orderId, token]);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries.slice(-MAX_STORED))));
  } catch {
    // Sin almacenamiento disponible el pedido solo podrá seguirse mientras la pestaña siga abierta
  }
}

export function orderTokenHeaders(orderId: string): Record<string, string> {
  const token = getOrderToken(orderId);
  return token ? { [ORDER_TOKEN_HEADER]: token } : {};
}
