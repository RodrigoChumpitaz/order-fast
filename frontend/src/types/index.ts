export type Role = "CUSTOMER" | "STAFF" | "ADMIN";

export interface UserProfile {
  _id: string;
  supabaseUserId: string;
  email: string;
  name: string;
  phone: string;
  role: Role;
  isActive: boolean;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  order: number;
  imageUrl: string;
  isActive: boolean;
}

export interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  isPromo: boolean;
  order: number | null;
  imageUrl: string;
  category: string | Category;
  stock: number | null;
  isAvailable: boolean;
  isActive: boolean;
}

export type TableStatus = "FREE" | "OCCUPIED";

export interface Table {
  _id: string;
  number: number;
  capacity: number;
  status: TableStatus;
  isActive: boolean;
}

export type OrderType = "DINE_IN" | "TAKEAWAY";

export const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_ACTIONS = ["confirm", "prepare", "markReady", "deliver", "cancel", "refund"] as const;
export type OrderAction = (typeof ORDER_ACTIONS)[number];

export const PAYMENT_METHODS = ["CASH", "CARD", "YAPE", "PLIN"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface OrderItem {
  product: string | Product;
  productName: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  date: string;
  comment: string;
  updatedBy: string | null;
}

export interface Order {
  _id: string;
  customer: string | UserProfile | null;
  guestName: string;
  guestPhone: string;
  type: OrderType;
  table: string | Table | null;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  pointsEarned: number;
  payment?: { method: PaymentMethod | null; registeredAt: string | null; registeredBy: string | null };
  status: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// Vista mínima que la API devuelve al comensal (sin datos del cliente)
export interface OrderTracking
  extends Pick<
    Order,
    "_id" | "type" | "items" | "subtotal" | "discount" | "total" | "pointsEarned" | "status" | "notes" | "createdAt" | "updatedAt"
  > {
  table: Pick<Table, "_id" | "number"> | string | null;
  statusHistory: Omit<OrderStatusHistoryEntry, "updatedBy">[];
  paymentMethod: PaymentMethod | null;
  review?: OrderReview | null;
}

export interface OrderReview {
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Review extends OrderReview {
  _id: string;
  customer: Pick<UserProfile, "_id" | "name" | "email"> | null;
  guestName: string;
  order: Pick<Order, "_id" | "type" | "total" | "createdAt"> | null;
}

export type DiscountType = "PERCENTAGE" | "FIXED_AMOUNT";

export interface CouponTemplate {
  _id: string;
  name: string;
  pointsCost: number;
  discountType: DiscountType;
  discountValue: number;
  validityDays: number;
  isActive: boolean;
}

export type CouponStatus = "AVAILABLE" | "USED" | "EXPIRED";

export interface Coupon {
  _id: string;
  template: CouponTemplate;
  uniqueCode: string;
  status: CouponStatus;
  expiresAt: string;
  usedAt: string | null;
}

export type PointsMovementType = "PURCHASE_ACCRUAL" | "COUPON_REDEMPTION" | "ADMIN_ADJUSTMENT";

export interface PointsMovement {
  _id: string;
  type: PointsMovementType;
  amount: number;
  resultingBalance: number;
  description: string;
  createdAt: string;
}

export interface LoyaltyConfig {
  pointsPerCurrencyUnit: number;
}

export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  message: string;
  order: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface DniRecord {
  dni: string;
  firstName: string;
  lastName: string;
  fullName: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface WaitEstimate {
  activeOrders: number;
  estimatedMinutes: number;
}
