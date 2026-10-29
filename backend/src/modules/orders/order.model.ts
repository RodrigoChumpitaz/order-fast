import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { ORDER_STATUSES } from "./order.state-machine";

export const ORDER_TYPES = ["DINE_IN", "TAKEAWAY"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const PAYMENT_METHODS = ["CASH", "CARD", "YAPE", "PLIN"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ORDER_ACTOR_TYPES = ["ADMIN", "STAFF", "CUSTOMER", "GUEST", "SYSTEM"] as const;
export type OrderActorType = (typeof ORDER_ACTOR_TYPES)[number];

const orderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderHistoryEntrySchema = new Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    date: { type: Date, default: Date.now },
    comment: { type: String, trim: true, default: "" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    actorType: { type: String, enum: ORDER_ACTOR_TYPES, default: null },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    guestName: { type: String, trim: true, default: "" },
    guestPhone: { type: String, trim: true, default: "" },
    // Hash SHA-256 de la credencial que recibe el invitado al crear el pedido; nunca se devuelve en consultas
    guestAccessTokenHash: { type: String, default: null, select: false },

    type: { type: String, enum: ORDER_TYPES, required: true },
    table: { type: Schema.Types.ObjectId, ref: "Table", default: null },

    items: { type: [orderItemSchema], required: true, validate: (v: unknown[]) => v.length > 0 },

    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    appliedCoupon: { type: Schema.Types.ObjectId, ref: "Coupon", default: null },
    total: { type: Number, required: true, min: 0 },

    pointsEarned: { type: Number, default: 0, min: 0 },

    // RF18: el staff registra cómo se cobró al confirmar el pedido. No se guardan datos de tarjeta.
    payment: {
      method: { type: String, enum: PAYMENT_METHODS, default: null },
      registeredAt: { type: Date, default: null },
      registeredBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },

    status: { type: String, enum: ORDER_STATUSES, default: "PENDING", required: true, index: true },
    statusHistory: { type: [orderHistoryEntrySchema], default: [] },

    notes: { type: String, trim: true, default: "" },

    // Límite para que un pedido PENDING sea atendido; al vencer se cancela y se devuelve el stock
    expiresAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.guestAccessTokenHash;
        return ret;
      },
    },
  },
);

orderSchema.pre("validate", function validateOrder(next) {
  if (this.type === "DINE_IN" && !this.table) {
    next(new Error("Un pedido de tipo DINE_IN requiere una mesa asignada"));
    return;
  }
  if (!this.customer && !this.guestName) {
    next(new Error("Un pedido sin cliente autenticado requiere un guestName"));
    return;
  }
  next();
});

orderSchema.index({ status: 1, expiresAt: 1 });

export type IOrder = InferSchemaType<typeof orderSchema>;
export type OrderDoc = HydratedDocument<IOrder>;

export const OrderModel = model("Order", orderSchema);
