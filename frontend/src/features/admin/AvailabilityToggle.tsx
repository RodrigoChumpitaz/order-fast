import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "@/lib/api";
import { useToastStore } from "@/stores/toastStore";
import type { Product } from "@/types";
import { setProductAvailability } from "./api";

// Marca un producto como agotado sin tocar su stock. Lo usan el administrador y el personal.
export function AvailabilityToggle({ product }: { product: Product }) {
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const mutation = useMutation({
    mutationFn: () => setProductAvailability(product._id, !product.isAvailable),
    onSuccess: (updated) => {
      showToast(`${updated.name}: ${updated.isAvailable ? "disponible otra vez" : "marcado como agotado"}`);
      return queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
  });

  return (
    <button
      type="button"
      onClick={() => mutation.mutate()}
      disabled={mutation.isPending}
      title={product.isAvailable ? "Marcar como agotado" : "Marcar como disponible"}
      aria-label={`${product.name}: ${product.isAvailable ? "disponible. Marcar como agotado" : "agotado. Marcar como disponible"}`}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-75 disabled:opacity-50 ${
        product.isAvailable ? "bg-status-delivered/15 text-status-delivered" : "bg-status-cancelled/15 text-status-cancelled"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {product.isAvailable ? "Disponible" : "Agotado"}
    </button>
  );
}
