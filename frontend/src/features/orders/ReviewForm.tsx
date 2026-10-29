import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { apiErrorMessage } from "@/lib/api";
import { useToastStore } from "@/stores/toastStore";
import type { OrderReview } from "@/types";
import { reviewOrder } from "./api";

export function Stars({ value, onChange }: { value: number; onChange?: (value: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(star)}
          aria-label={`${star} estrella${star === 1 ? "" : "s"}`}
          className="text-primary disabled:cursor-default"
        >
          <Star size={22} fill={star <= value ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

// RF20: calificación del pedido una vez entregado
export function ReviewForm({ orderId, review }: { orderId: string; review: OrderReview | null | undefined }) {
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  const mutation = useMutation({
    mutationFn: () => reviewOrder(orderId, { rating, comment: comment.trim() || undefined }),
    onSuccess: () => {
      showToast("¡Gracias por tu calificación!");
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
  });

  if (review) {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
        <h2 className="font-display text-base font-semibold text-ink">Tu calificación</h2>
        <Stars value={review.rating} />
        {review.comment && <p className="text-sm text-muted">{review.comment}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
      <h2 className="font-display text-base font-semibold text-ink">¿Qué tal estuvo tu pedido?</h2>
      <Stars value={rating} onChange={setRating} />
      <textarea
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-primary"
        rows={3}
        maxLength={500}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Cuéntanos tu experiencia (opcional)"
      />
      <Button onClick={() => mutation.mutate()} disabled={rating === 0 || mutation.isPending}>
        {mutation.isPending ? "Enviando..." : "Enviar calificación"}
      </Button>
    </div>
  );
}
