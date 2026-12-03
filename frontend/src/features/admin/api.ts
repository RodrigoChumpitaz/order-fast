import { api, type ApiSuccess } from "@/lib/api";
import type {
  Category,
  CouponTemplate,
  DiscountType,
  LoyaltyConfig,
  PaginationMeta,
  Product,
  Review,
  Role,
  Table,
  TableStatus,
  UserProfile,
} from "@/types";

export interface CategoryInput {
  name: string;
  order?: number;
  imageUrl?: string;
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const { data } = await api.post<ApiSuccess<Category>>("/categories", input);
  return data.data;
}

export async function updateCategory(id: string, input: Partial<CategoryInput>): Promise<Category> {
  const { data } = await api.patch<ApiSuccess<Category>>(`/categories/${id}`, input);
  return data.data;
}

export async function deleteCategory(id: string): Promise<void> {
  await api.delete(`/categories/${id}`);
}

export interface ProductInput {
  name: string;
  description?: string;
  price: number;
  compareAtPrice?: number | null;
  isPromo?: boolean;
  order?: number | null;
  imageUrl?: string;
  category: string;
  stock?: number | null;
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { data } = await api.post<ApiSuccess<Product>>("/products", input);
  return data.data;
}

export async function updateProduct(id: string, input: Partial<ProductInput>): Promise<Product> {
  const { data } = await api.patch<ApiSuccess<Product>>(`/products/${id}`, input);
  return data.data;
}

export async function setProductAvailability(id: string, isAvailable: boolean): Promise<Product> {
  const { data } = await api.patch<ApiSuccess<Product>>(`/products/${id}/availability`, { isAvailable });
  return data.data;
}

export async function uploadImage(blob: Blob): Promise<string> {
  const { data } = await api.post<ApiSuccess<{ url: string }>>("/images", blob, {
    headers: { "Content-Type": blob.type },
  });
  return data.data.url;
}

export async function deleteProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`);
}

export interface TableInput {
  number: number;
  capacity?: number;
  status?: TableStatus;
}

export async function fetchTables(): Promise<Table[]> {
  const { data } = await api.get<ApiSuccess<Table[]>>("/tables");
  return data.data;
}

export async function createTable(input: TableInput): Promise<Table> {
  const { data } = await api.post<ApiSuccess<Table>>("/tables", input);
  return data.data;
}

export async function updateTable(id: string, input: Partial<TableInput>): Promise<Table> {
  const { data } = await api.patch<ApiSuccess<Table>>(`/tables/${id}`, input);
  return data.data;
}

export async function deleteTable(id: string): Promise<void> {
  await api.delete(`/tables/${id}`);
}

export async function fetchTableQrObjectUrl(id: string): Promise<string> {
  const { data } = await api.get(`/tables/${id}/qr`, { responseType: "blob" });
  return URL.createObjectURL(data as Blob);
}

export async function fetchUsers(): Promise<UserProfile[]> {
  const { data } = await api.get<ApiSuccess<UserProfile[]>>("/users");
  return data.data;
}

export async function updateUserRole(id: string, role: Role): Promise<UserProfile> {
  const { data } = await api.patch<ApiSuccess<UserProfile>>(`/users/${id}/role`, { role });
  return data.data;
}

export async function fetchLoyaltyConfig(): Promise<LoyaltyConfig> {
  const { data } = await api.get<ApiSuccess<LoyaltyConfig>>("/loyalty/config");
  return data.data;
}

export async function updateLoyaltyConfig(input: LoyaltyConfig): Promise<LoyaltyConfig> {
  const { data } = await api.patch<ApiSuccess<LoyaltyConfig>>("/loyalty/config", input);
  return data.data;
}

export interface CouponTemplateInput {
  name: string;
  pointsCost: number;
  discountType: DiscountType;
  discountValue: number;
  validityDays: number;
}

export async function createCouponTemplate(input: CouponTemplateInput): Promise<CouponTemplate> {
  const { data } = await api.post<ApiSuccess<CouponTemplate>>("/loyalty/coupon-templates", input);
  return data.data;
}

export async function updateCouponTemplate(id: string, input: Partial<CouponTemplateInput>): Promise<CouponTemplate> {
  const { data } = await api.patch<ApiSuccess<CouponTemplate>>(`/loyalty/coupon-templates/${id}`, input);
  return data.data;
}

export async function deleteCouponTemplate(id: string): Promise<void> {
  await api.delete(`/loyalty/coupon-templates/${id}`);
}

export interface ReviewsResult {
  reviews: Review[];
  average: number | null;
  meta: PaginationMeta;
}

export async function fetchReviews(page: number, limit: number): Promise<ReviewsResult> {
  const { data } = await api.get<ApiSuccess<{ reviews: Review[]; average: number | null }>>("/reviews", {
    params: { page, limit },
  });
  return {
    ...data.data,
    meta: data.meta ?? { page, limit, total: data.data.reviews.length, totalPages: 1 },
  };
}
