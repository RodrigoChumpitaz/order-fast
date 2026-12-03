import { useState } from "react";
import { Drumstick, Heart, Plus } from "lucide-react";
import type { Product } from "@/types";
import { useCartStore } from "@/stores/cartStore";
import { useFavoritesStore } from "@/stores/favoritesStore";
import { useToastStore } from "@/stores/toastStore";
import { useAuth } from "@/auth/AuthProvider";
import { ProductDetailModal } from "./ProductDetailModal";
import { ProductImage } from "./ProductImage";
import { ProductPrice } from "./ProductPrice";

// Con mouse la tarjeta se levanta y la foto se acerca. En pantallas táctiles la foto se acerca al
// deslizar la carta (scroll-zoom, en index.css) y la tarjeta se hunde un poco al tocarla.
// Los productos agotados no se mueven, ni tampoco si el dispositivo pide menos animaciones.
const CARD_MOTION =
  "motion-safe:group-hover:-translate-y-1.5 motion-safe:group-active:scale-[0.96] group-active:duration-100";
const IMAGE_MOTION =
  "scroll-zoom transition-[scale] duration-500 ease-out motion-safe:group-hover:scale-110";

export function ProductCard({ product }: { product: Product }) {
  const { profile } = useAuth();
  const addProduct = useCartStore((state) => state.addProduct);
  const isFavorite = useFavoritesStore((state) => state.productIds.includes(product._id));
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);
  const showToast = useToastStore((state) => state.showToast);
  const [detailOpen, setDetailOpen] = useState(false);

  const isStaff = profile?.role === "STAFF" || profile?.role === "ADMIN";
  const outOfStock = product.stock !== null && product.stock <= 0;
  const disabled = !product.isAvailable || outOfStock;
  const highlighted = product.isPromo && !disabled;

  function handleAdd() {
    addProduct(product);
    showToast(`${product.name} agregado al carrito`);
  }

  return (
    // La animación va en el div y no en el article: un elemento con transform encierra dentro de sí
    // a la ventana de detalle (position: fixed), y además la tarjeta temblaría con el mouse en su borde
    <article className="group">
      <div
        className={`relative flex h-full flex-col rounded-xl border-2 bg-surface transition-[translate,scale,box-shadow] duration-300 ease-out ${
          highlighted
            ? "border-primary shadow-[0_2px_14px_color-mix(in_srgb,var(--color-primary)_40%,transparent)]"
            : "border-transparent shadow-md group-hover:shadow-xl"
        } ${disabled ? "" : CARD_MOTION}`}
      >
        {highlighted && (
          <span className="absolute -top-3.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase text-primary-foreground shadow-md">
            <Drumstick size={14} aria-hidden />
            Promo del día
          </span>
        )}

        <button
          onClick={() => setDetailOpen(true)}
          aria-label={`Ver detalle de ${product.name}`}
          // clip y no hidden: hidden crearía otra zona de scroll y scroll-zoom dejaría de seguir a la página
          className="relative block cursor-pointer overflow-clip rounded-t-[10px]"
        >
          <ProductImage
            imageUrl={product.imageUrl}
            alt={product.name}
            className={`aspect-square w-full ${disabled ? "opacity-60 grayscale" : IMAGE_MOTION}`}
          />
          {disabled && (
            <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1.5 text-center text-xs font-semibold text-surface">
              Agotado
            </span>
          )}
        </button>

        <div className="flex flex-1 flex-col gap-2 p-2.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-base font-medium leading-tight text-ink">{product.name}</h3>
            <button
              onClick={() => toggleFavorite(product._id)}
              aria-label={isFavorite ? `Quitar ${product.name} de favoritos` : `Agregar ${product.name} a favoritos`}
              aria-pressed={isFavorite}
              className="-m-1.5 shrink-0 cursor-pointer p-1.5 text-primary"
            >
              <Heart size={20} fill={isFavorite ? "currentColor" : "none"} />
            </button>
          </div>
          <p className="line-clamp-2 text-sm leading-snug text-muted">{product.description}</p>
          <div className="mt-auto flex min-h-10 items-center justify-between gap-2 pt-1">
            <ProductPrice product={product} className="text-lg leading-tight" />
            {!isStaff && (
              <button
                disabled={disabled}
                onClick={handleAdd}
                aria-label={`Agregar ${product.name} al carrito`}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus size={24} />
              </button>
            )}
          </div>
        </div>
      </div>

      <ProductDetailModal
        product={product}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        canOrder={!isStaff}
        onAdd={handleAdd}
      />
    </article>
  );
}
