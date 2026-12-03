import { env } from "./env";

const MAX_SIDE = 800;

// Las imágenes subidas desde el panel se guardan como "/images/<id>", relativas a la API
export function isUploadedImage(imageUrl: string): boolean {
  return imageUrl.startsWith("/images/");
}

export function resolveImageUrl(imageUrl: string): string {
  return isUploadedImage(imageUrl) ? `${env.apiBaseUrl}${imageUrl}` : imageUrl;
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
}

// Reduce la foto antes de subirla: una de celular pesa varios MB y la carta la muestra pequeña
export async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("No se pudo leer la imagen. Usa un archivo JPG, PNG o WebP.");

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const webp = await toBlob(canvas, "image/webp");
  if (webp?.type === "image/webp") return webp;

  // Safari no genera WebP: se usa JPG, con fondo blanco porque no admite transparencia
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const jpeg = await toBlob(canvas, "image/jpeg");
  if (!jpeg) throw new Error("No se pudo procesar la imagen. Intenta con otra.");
  return jpeg;
}
