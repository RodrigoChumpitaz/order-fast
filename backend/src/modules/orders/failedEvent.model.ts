import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";

export const ORDER_EVENT_TYPES = ["REALTIME_BROADCAST", "NOTIFICATION"] as const;
export type OrderEventType = (typeof ORDER_EVENT_TYPES)[number];

// Bandeja de eventos de pedidos que no se pudieron entregar tras los reintentos inmediatos.
// La tarea de mantenimiento periódica los vuelve a intentar.
const failedEventSchema = new Schema(
  {
    type: { type: String, enum: ORDER_EVENT_TYPES, required: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    attempts: { type: Number, default: 1 },
    lastError: { type: String, default: "" },
    resolvedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

export type IFailedEvent = InferSchemaType<typeof failedEventSchema>;
export type FailedEventDoc = HydratedDocument<IFailedEvent>;

export const FailedEventModel = model("FailedEvent", failedEventSchema);
