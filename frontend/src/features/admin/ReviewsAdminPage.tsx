import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@/components/ui/Spinner";
import { Pagination } from "@/components/ui/Pagination";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { Stars } from "@/features/orders/ReviewForm";
import { fetchReviews } from "./api";

const PAGE_SIZE = 10;

export function ReviewsAdminPage() {
  const [page, setPage] = useState(1);
  const reviewsQuery = useQuery({ queryKey: ["reviews", page], queryFn: () => fetchReviews(page, PAGE_SIZE) });
  const data = reviewsQuery.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">Reseñas</h1>
        {data?.average != null && (
          <div className="flex items-center gap-2">
            <Stars value={Math.round(data.average)} />
            <span className="text-sm font-semibold text-ink">
              {data.average.toFixed(1)} · {data.meta.total} reseña{data.meta.total === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </div>

      {reviewsQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {data && data.reviews.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">Todavía no hay reseñas.</p>
      )}

      <div className="flex flex-col gap-3">
        {data?.reviews.map((review) => (
          <div key={review._id} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <Stars value={review.rating} />
              <span className="text-xs text-muted">{formatDateTime(review.createdAt)}</span>
            </div>
            {review.comment && <p className="text-sm text-ink">{review.comment}</p>}
            <p className="text-xs text-muted">
              {review.customer?.name || review.customer?.email || review.guestName || "Cliente"}
              {review.order &&
                ` · Pedido #${review.order._id.slice(-6).toUpperCase()} · ${formatCurrency(review.order.total)}`}
            </p>
          </div>
        ))}
      </div>

      {data && (
        <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} onPageChange={setPage} />
      )}
    </div>
  );
}
