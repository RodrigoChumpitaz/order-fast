import { ReviewModel } from "./review.model";
import { getOwnOrder, type OrderActor } from "../orders/order.service";
import { BusinessRuleError } from "../../shared/errors/AppError";
import { isDuplicateKeyError } from "../../shared/utils/mongoErrors";

// RF20: solo el dueño del pedido (cliente o invitado con credencial) y solo cuando ya fue entregado
export async function createReview(orderId: string, actor: OrderActor, input: { rating: number; comment?: string }) {
  const order = await getOwnOrder(orderId, actor);
  if (order.status !== "DELIVERED") {
    throw new BusinessRuleError("Solo puedes calificar un pedido que ya fue entregado.");
  }

  try {
    return await ReviewModel.create({
      order: order._id,
      customer: order.customer ?? null,
      guestName: order.customer ? "" : order.guestName,
      rating: input.rating,
      comment: input.comment ?? "",
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new BusinessRuleError("Este pedido ya fue calificado.");
    throw error;
  }
}

export async function findReviewByOrder(orderId: unknown) {
  return ReviewModel.findOne({ order: orderId }).select("rating comment createdAt");
}

export async function listReviews(filters: { page: number; limit: number }) {
  const [reviews, total, stats] = await Promise.all([
    ReviewModel.find()
      .populate("customer", "name email")
      .populate("order", "type total createdAt")
      .sort({ createdAt: -1 })
      .skip((filters.page - 1) * filters.limit)
      .limit(filters.limit),
    ReviewModel.countDocuments(),
    ReviewModel.aggregate<{ average: number }>([{ $group: { _id: null, average: { $avg: "$rating" } } }]),
  ]);
  const average = stats[0] ? Math.round(stats[0].average * 10) / 10 : null;
  return { reviews, total, average };
}
