import { ImageModel } from "./image.model";
import { CategoryModel } from "../categories/category.model";
import { ProductModel } from "../products/product.model";
import { BusinessRuleError, NotFoundError } from "../../shared/errors/AppError";

const IMAGE_PATH = /^\/images\/([0-9a-fA-F]{24})$/;

// El tipo se deduce del contenido: la cabecera Content-Type la decide quien sube el archivo
function detectContentType(data: Buffer): string | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function createImage(data: unknown) {
  const contentType = Buffer.isBuffer(data) ? detectContentType(data) : null;
  if (!contentType) throw new BusinessRuleError("El archivo debe ser una imagen JPG, PNG o WebP.");
  const image = await ImageModel.create({ data, contentType });
  return { url: `/images/${image.id}` };
}

export async function getImage(id: string) {
  const image = await ImageModel.findById(id);
  if (!image) throw new NotFoundError("Imagen no encontrada.");
  return image;
}

export async function deleteImageIfUnused(imageUrl: string) {
  const id = IMAGE_PATH.exec(imageUrl)?.[1];
  if (!id || (await ProductModel.exists({ imageUrl })) || (await CategoryModel.exists({ imageUrl }))) return;
  await ImageModel.deleteOne({ _id: id });
}
