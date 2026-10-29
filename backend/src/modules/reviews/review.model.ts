import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";

const reviewSchema = new Schema(
  {
    // Una sola reseña por pedido
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: "User", default: null },
    guestName: { type: String, trim: true, default: "" },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, default: "" },
  },
  { timestamps: true },
);

export type IReview = InferSchemaType<typeof reviewSchema>;
export type ReviewDoc = HydratedDocument<IReview>;

export const ReviewModel = model("Review", reviewSchema);
