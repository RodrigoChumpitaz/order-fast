import { useState, type ChangeEvent } from "react";
import { Trash2, Upload } from "lucide-react";
import { ProductImage } from "@/features/catalog/ProductImage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { isUploadedImage, prepareImage } from "@/lib/image";

// Imagen elegida que todavía no se sube: se envía recién al guardar el formulario
export interface PendingImage {
  blob: Blob;
  previewUrl: string;
}

interface ImageFieldProps {
  imageUrl: string;
  pending: PendingImage | null;
  onPick: (pending: PendingImage) => void;
  onUrlChange: (imageUrl: string) => void;
  hint?: string;
}

export function ImageField({
  imageUrl,
  pending,
  onPick,
  onUrlChange,
  hint = "Se ve mejor cuadrada y con fondo claro.",
}: ImageFieldProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setErrorMessage(null);
    try {
      const blob = await prepareImage(file);
      onPick({ blob, previewUrl: URL.createObjectURL(blob) });
    } catch (error) {
      setErrorMessage((error as Error).message);
    }
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-ink">Imagen (opcional)</span>
      <div className="flex gap-3">
        <ProductImage
          imageUrl={pending?.previewUrl ?? imageUrl}
          alt="Vista previa"
          className="h-28 w-28 shrink-0 rounded-lg border border-border"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex gap-2">
            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-semibold text-ink transition-colors focus-within:border-primary hover:bg-background">
              <Upload size={16} aria-hidden />
              {pending || imageUrl ? "Cambiar foto" : "Subir foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} className="sr-only" />
            </label>
            {(pending || imageUrl) && (
              <Button variant="secondary" onClick={() => onUrlChange("")} aria-label="Quitar imagen">
                <Trash2 size={16} />
              </Button>
            )}
          </div>
          <Input
            aria-label="URL de la imagen"
            placeholder="o pega un enlace https://..."
            value={pending || isUploadedImage(imageUrl) ? "" : imageUrl}
            onChange={(e) => onUrlChange(e.target.value.trim())}
          />
          <p className="text-xs text-muted">{hint}</p>
        </div>
      </div>
      {errorMessage && <p className="mt-1 text-sm text-status-cancelled">{errorMessage}</p>}
    </div>
  );
}
