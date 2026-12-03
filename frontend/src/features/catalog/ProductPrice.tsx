import { discountPercent, formatCurrency } from "@/lib/format";
import type { Product } from "@/types";

export function ProductPrice({ product, className = "" }: { product: Product; className?: string }) {
  const percent = discountPercent(product);

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span className={`whitespace-nowrap font-display font-semibold text-ink ${className}`}>
        {formatCurrency(product.price)}
      </span>
      {percent > 0 && product.compareAtPrice !== null && (
        <span className="flex items-center gap-1.5">
          <s className="whitespace-nowrap text-xs text-primary">{formatCurrency(product.compareAtPrice)}</s>
          <span className="rounded bg-primary px-1 py-0.5 text-xs font-bold leading-none text-primary-foreground">
            -{percent}%
          </span>
        </span>
      )}
    </div>
  );
}
