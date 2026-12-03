import { Schema, model, type InferSchemaType } from "mongoose";

// Saldo de puntos vigente de cada cliente. El historial (PointsLedger) es el registro de movimientos;
// este documento es la fuente del saldo y se modifica solo con $inc condicional, así dos canjes
// simultáneos no pueden gastar los mismos puntos.
const loyaltyAccountSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    balance: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true },
);

export type ILoyaltyAccount = InferSchemaType<typeof loyaltyAccountSchema>;

export const LoyaltyAccountModel = model("LoyaltyAccount", loyaltyAccountSchema);
