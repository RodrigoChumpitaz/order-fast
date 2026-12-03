import type { CouponTemplate, OrderStatus, PaymentMethod, Product, Role } from "@/types";

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(amount);
}

// Porcentaje de rebaja respecto al precio anterior; 0 si el producto no está rebajado
export function discountPercent(product: Pick<Product, "price" | "compareAtPrice">): number {
  if (!product.compareAtPrice || product.compareAtPrice <= product.price) return 0;
  return Math.round((1 - product.price / product.compareAtPrice) * 100);
}

export function formatDateTime(isoDate: string): string {
  return new Date(isoDate).toLocaleString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmado",
  PREPARING: "Preparando",
  READY: "Listo",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
  REFUNDED: "Reembolsado",
};

export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  PENDING: "var(--color-status-pending)",
  CONFIRMED: "var(--color-status-confirmed)",
  PREPARING: "var(--color-status-preparing)",
  READY: "var(--color-status-ready)",
  DELIVERED: "var(--color-status-delivered)",
  CANCELLED: "var(--color-status-cancelled)",
  REFUNDED: "var(--color-status-refunded)",
};

const PROGRESS: Record<OrderStatus, number> = {
  PENDING: 10,
  CONFIRMED: 30,
  PREPARING: 60,
  READY: 85,
  DELIVERED: 100,
  CANCELLED: 100,
  REFUNDED: 100,
};

export function getOrderProgress(status: OrderStatus): number {
  return PROGRESS[status];
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  YAPE: "Yape",
  PLIN: "Plin",
};

export const ROLE_LABEL: Record<Role, string> = {
  CUSTOMER: "Cliente",
  STAFF: "Staff",
  ADMIN: "Administrador",
};

export function formatDiscount(template: Pick<CouponTemplate, "discountType" | "discountValue">): string {
  return template.discountType === "PERCENTAGE"
    ? `${template.discountValue}% de descuento`
    : `${formatCurrency(template.discountValue)} de descuento`;
}

// Estimación para mostrar antes de pedir; el total definitivo siempre lo calcula el servidor
export function estimateDiscount(
  subtotal: number,
  template: Pick<CouponTemplate, "discountType" | "discountValue">,
): number {
  const raw = template.discountType === "PERCENTAGE" ? subtotal * (template.discountValue / 100) : template.discountValue;
  return Math.round(Math.min(raw, subtotal) * 100) / 100;
}

// "MARÍA ELENA QUISPE" -> "María Elena Quispe"
export function toTitleCase(text: string): string {
  return text.toLocaleLowerCase("es-PE").replace(/(^|\s)\p{L}/gu, (match) => match.toLocaleUpperCase("es-PE"));
}
