export type AdminOrderStatus =
  | "Pending"
  | "Processing"
  | "Handed to Delivery"
  | "Completed"
  | "Cancelled";

export type OrderStatusActor = "system" | "seller" | "admin";

export interface AdminMonthlyStat {
  month: string;
  gmv: number;
  orders: number;
}

export interface AdminRecentOrder {
  id: string;
  customer: string;
  seller: string;
  date: string;
  total: number;
  status: AdminOrderStatus;
}

export interface AdminPendingItem {
  id: string;
  type: "Seller" | "Hero Ad" | "Support";
  title: string;
  time: string;
}

export interface AdminOrderItem {
  id: string;
  title: string;
  variant?: string;
  qty: number;
  unitPrice: number;
}

export interface AdminOrder {
  id: string;
  date: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryArea: "Inside Dhaka" | "Outside Dhaka";
  sellerName: string;
  sellerPhone: string;
  sellerAddress: string;
  paymentMethod: "Cash on Delivery" | "bKash" | "Nagad" | "Visa" | "Mastercard";
  voucherCode?: string;
  voucherDiscount: number;
  deliveryFee: number;
  items: AdminOrderItem[];
  status: AdminOrderStatus;
  updatedBy: OrderStatusActor;
}

export type AdminSellerStatus =
  | "Approved"
  | "Pending"
  | "Suspended"
  | "Rejected";

export interface SellerTopProduct {
  title: string;
  sold: number;
  revenue: number;
}

export interface AdminSeller {
  id: string;
  name: string;
  initials: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  joinedAt: string;
  status: AdminSellerStatus;
  subscriptionPlan: string;
  rating: string;
  productCount: number;
  completedOrders: number;
  cancelledOrders: number;
  totalEarnings: number;
  topProducts: SellerTopProduct[];
}

export type AdminCustomerStatus = "Active" | "Blocked";

export interface CustomerRecentOrder {
  orderId: string;
  productTitle: string;
  date: string;
  total: number;
  status: AdminOrderStatus;
}

export interface AdminCustomer {
  id: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  address: string;
  joinedAt: string;
  status: AdminCustomerStatus;
  totalOrders: number;
  confirmedOrders: number;
  cancelledOrders: number;
  totalSpent: number;
  recentOrders: CustomerRecentOrder[];
}

export interface AdminReview {
  id: string;
  productTitle: string;
  sellerName: string;
  customerName: string;
  initials: string;
  rating: number;
  date: string;
  comment: string;
}

export type SubscriptionTierTone = "neutral" | "primary" | "accent";

export interface AdminSubscriptionPlan {
  id: string;
  name: string;
  tierLabel: string;
  tierTone: SubscriptionTierTone;
  dailyAds: number;
  dailyRate: number;
  features: string[];
  activeSubscribers: number;
  active: boolean;
}

export type SellerSubscriptionStatus = "Active" | "Expiring Soon" | "Expired";

export interface AdminSellerSubscription {
  id: string;
  sellerId: string;
  sellerName: string;
  initials: string;
  ownerName: string;
  phone: string;
  planName: string;
  dailyRate: number;
  dailyAds: number;
  durationDays: number;
  adsUsedToday: number;
  totalPaid: number;
  paymentMethod: "bKash" | "Nagad" | "Visa" | "Mastercard";
  startDate: string;
  endDate: string;
  daysRemaining: number;
  status: SellerSubscriptionStatus;
}

export type HeroAdApprovalStatus = "Pending" | "Live" | "Paused" | "Rejected";

export interface AdminHeroAd {
  id: string;
  sellerId: string;
  sellerName: string;
  initials: string;
  planName: string;
  targetUrl: string;
  imageUrl: string;
  submittedAt: string;
  status: HeroAdApprovalStatus;
  views: number;
  clicks: number;
}

export type SpecAttributeType = "select" | "text" | "number" | "date";

export interface VariantAttributeDef {
  key: string;
  label: string;
  presets: string[];
  allowCustom: boolean;
}

export interface SpecAttributeDef {
  key: string;
  label: string;
  type: SpecAttributeType;
  placeholder?: string;
  options?: string[];
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  colorKey: string | null;
  parentId: string | null;
  parent: { id: string; name: string; slug: string } | null;
  childrenCount: number;
  variantAttributes: VariantAttributeDef[];
  specAttributes: SpecAttributeDef[];
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type AdminProductStatus = "ACTIVE" | "DRAFT";
export type AdminStoreLifecycleStatus =
  | "PENDING"
  | "APPROVED"
  | "SUSPENDED"
  | "REJECTED";

export interface AdminProductImage {
  id: string;
  url: string;
  publicId: string | null;
  sortOrder: number;
}

export interface AdminProductVariant {
  id: string;
  attrs: Record<string, string>;
  price: number;
  salePrice: number | null;
  stock: number;
  sku: string;
}

export interface AdminProductSellerInfo {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  businessHours: string | null;
  rating: number;
  reviewCount: number;
  status: AdminStoreLifecycleStatus;
  isPaused: boolean;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  ownerVerified: boolean;
}

export interface AdminProduct {
  id: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  title: string;
  slug: string;
  brand: string;
  description: string;
  images: AdminProductImage[];
  specs: Record<string, string>;
  hasVariants: boolean;
  variantOptions: Record<string, string[]>;
  variants: AdminProductVariant[];
  status: AdminProductStatus;
  rating: number;
  reviewCount: number;
  soldCount: number;
  createdAt: string;
  updatedAt: string;
  seller: AdminProductSellerInfo;
}
