import { CategoryModel } from "./category.model";
import { deleteImageIfUnused } from "../images/image.service";
import { AppError, NotFoundError } from "../../shared/errors/AppError";
import { isDuplicateKeyError, duplicateKeyField } from "../../shared/utils/mongoErrors";
import { slugify } from "../../shared/utils/slugify";

interface CreateCategoryInput {
  name: string;
  order?: number;
  imageUrl?: string;
}

interface UpdateCategoryInput {
  name?: string;
  order?: number;
  imageUrl?: string;
  isActive?: boolean;
}

export async function listCategories() {
  return CategoryModel.find({ isActive: true }).sort({ order: 1, name: 1 });
}

export async function getCategoryById(id: string) {
  const category = await CategoryModel.findById(id);
  if (!category) throw new NotFoundError("Categoría no encontrada.");
  return category;
}

export async function createCategory(input: CreateCategoryInput) {
  const slug = slugify(input.name);
  // El nombre de una categoría eliminada sigue reservado: crearla de nuevo la recupera con su foto y sus productos
  const deleted = await CategoryModel.findOne({ slug, isActive: false });
  if (deleted) {
    return updateCategory(deleted.id, {
      name: input.name,
      order: input.order ?? 0,
      imageUrl: input.imageUrl || undefined,
      isActive: true,
    });
  }

  try {
    return await CategoryModel.create({
      name: input.name,
      slug,
      order: input.order ?? 0,
      imageUrl: input.imageUrl ?? "",
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(`El campo '${duplicateKeyField(error)}' ya está en uso.`, 409);
    }
    throw error;
  }
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  const category = await getCategoryById(id);
  const previousImageUrl = category.imageUrl;

  if (input.name !== undefined) {
    category.name = input.name;
    category.slug = slugify(input.name);
  }
  if (input.order !== undefined) category.order = input.order;
  if (input.imageUrl !== undefined) category.imageUrl = input.imageUrl;
  if (input.isActive !== undefined) category.isActive = input.isActive;

  try {
    await category.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(`El campo '${duplicateKeyField(error)}' ya está en uso.`, 409);
    }
    throw error;
  }
  if (previousImageUrl !== category.imageUrl) await deleteImageIfUnused(previousImageUrl);
  return category;
}

export async function deleteCategory(id: string) {
  const category = await getCategoryById(id);
  category.isActive = false;
  await category.save();
  return category;
}
