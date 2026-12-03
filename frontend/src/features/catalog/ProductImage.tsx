import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { resolveImageUrl } from "@/lib/image";

interface ProductImageProps {
  imageUrl: string;
  alt: string;
  className?: string;
}

// Muestra un ícono cuando el producto no tiene imagen o el enlace dejó de funcionar
export function ProductImage({ imageUrl, alt, className = "" }: ProductImageProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!imageUrl || failedUrl === imageUrl) {
    return (
      <div className={`flex items-center justify-center bg-background text-muted ${className}`}>
        <UtensilsCrossed className="h-1/3 max-h-12 w-1/3 max-w-12 opacity-50" strokeWidth={1.5} aria-hidden />
      </div>
    );
  }

  return (
    <img
      src={resolveImageUrl(imageUrl)}
      alt={alt}
      loading="lazy"
      onError={() => setFailedUrl(imageUrl)}
      className={`object-cover ${className}`}
    />
  );
}
