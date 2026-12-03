import type { OrderStatus } from "@/types";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL } from "@/lib/format";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    // Tinte suave: fondo tenue del color del estado, texto y punto en el color pleno
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{
        color: ORDER_STATUS_COLOR[status],
        backgroundColor: `color-mix(in srgb, ${ORDER_STATUS_COLOR[status]} 14%, transparent)`,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
