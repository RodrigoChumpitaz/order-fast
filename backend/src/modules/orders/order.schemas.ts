import { z } from "zod";
import { objectIdSchema } from "../../shared/validation/common.schemas";
import { ORDER_TYPES, PAYMENT_METHODS } from "./order.model";
import { ORDER_ACTIONS, ORDER_STATUSES } from "./order.state-machine";

export const MAX_ORDER_ITEMS = 30;
export const MAX_ITEM_QUANTITY = 50;

const orderItemInputSchema = z.object({
  product: objectIdSchema,
  quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
});

export const createOrderSchema = z
  .object({
    type: z.enum(ORDER_TYPES),
    table: objectIdSchema.optional(),
    items: z.array(orderItemInputSchema).min(1).max(MAX_ORDER_ITEMS),
    notes: z.string().max(300).optional().default(""),
    guestName: z.string().min(1).max(60).optional(),
    guestPhone: z.string().regex(/^\d{1,9}$/, "El teléfono debe tener solo dígitos (máximo 9).").optional(),
    couponCode: z.string().min(1).max(50).optional(),
  })
  .refine((data) => data.type !== "DINE_IN" || !!data.table, {
    message: "El campo 'table' es obligatorio para pedidos de tipo DINE_IN.",
    path: ["table"],
  });

export const listMyOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const listOrdersQuerySchema = listMyOrdersQuerySchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
});

export const updateOrderStatusSchema = z
  .object({
    action: z.enum(ORDER_ACTIONS),
    comment: z.string().max(300).optional().default(""),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  })
  .refine((data) => data.action !== "confirm" || !!data.paymentMethod, {
    message: "Debes indicar el método de pago al confirmar el pedido.",
    path: ["paymentMethod"],
  });
