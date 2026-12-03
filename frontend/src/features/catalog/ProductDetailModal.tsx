import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { Product } from "@/types";
import { ProductImage } from "./ProductImage";
import { ProductPrice } from "./ProductPrice";

interface ProductDetailModalProps {
  product: Product;
  open: boolean;
  onClose: () => void;
  canOrder: boolean;
  onAdd: () => void;
}

export function ProductDetailModal({ product, open, onClose, canOrder, onAdd }: ProductDetailModalProps) {
  const outOfStock = product.stock !== null && product.stock <= 0;
  const disabled = !product.isAvailable || outOfStock;

  return (
    <Modal open={open} onClose={onClose} title={product.name}>
      <div className="flex flex-col gap-4">
        {product.imageUrl && (
          <ProductImage imageUrl={product.imageUrl} alt={product.name} className="h-64 w-full rounded-lg" />
        )}
        <p className="text-sm text-muted">{product.description || "Sin descripción."}</p>
        <div className="flex items-center justify-between">
          <ProductPrice product={product} className="text-xl" />
          <span className="text-xs text-muted">
            {disabled ? "Agotado" : product.stock !== null ? `${product.stock} disponibles` : "Disponible"}
          </span>
        </div>
        {canOrder && (
          <Button
            disabled={disabled}
            onClick={() => {
              onAdd();
              onClose();
            }}
            className="w-full"
          >
            Agregar al carrito
          </Button>
        )}
      </div>
    </Modal>
  );
}
