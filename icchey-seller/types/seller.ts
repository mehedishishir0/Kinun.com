export type SellerOrderStatus =
  | "Pending"
  | "Processing"
  | "Handed to Delivery"
  | "Completed"
  | "Cancelled";

export type OrderStatusActor = "system" | "seller" | "admin";

export interface SellerMonthlyStat {
  month: string;
  revenue: number;
  orders: number;
}

export interface SellerRecentOrder {
  id: string;
  customer: string;
  date: string;
  items: number;
  total: number;
  status: SellerOrderStatus;
}

export interface SellerOrderItem {
  id: string;
  title: string;
  variant?: string;
  qty: number;
  unitPrice: number;
}

export interface SellerOrder {
  id: string;
  date: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryArea: "Inside Dhaka" | "Outside Dhaka";
  paymentMethod: "Cash on Delivery" | "bKash" | "Nagad" | "Visa" | "Mastercard";
  voucherCode?: string;
  voucherDiscount: number;
  deliveryFee: number;
  items: SellerOrderItem[];
  status: SellerOrderStatus;
  updatedBy: OrderStatusActor;
}

export type AttributeInputType = "select" | "text" | "number" | "date";

export interface VariantAttributeDef {
  key: string;
  label: string;
  presets: string[];
  allowCustom: boolean;
}

export interface SpecAttributeDef {
  key: string;
  label: string;
  type: AttributeInputType;
  placeholder?: string;
  options?: string[];
}

export interface CategorySchema {
  id: string;
  name: string;
  variantAttributes: VariantAttributeDef[];
  specAttributes: SpecAttributeDef[];
}

export type SellerProductStatus = "Active" | "Draft";

export type StoreStatus = "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";

export interface SellerStore {
  id: string;
  userId: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  businessHours: string | null;
  status: StoreStatus;
  rejectionReason: string | null;
  approvedAt: string | null;
  suspendedAt: string | null;
  isPaused: boolean;
  pausedAt: string | null;
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SellerProductVariant {
  id: string;
  attrs: Record<string, string>;
  price: number;
  salePrice?: number;
  stock: number;
  sku: string;
}

export interface SellerProduct {
  id: string;
  title: string;
  brand: string;
  categoryId: string;
  categoryName: string;
  description: string;
  images: string[];
  specs: Record<string, string>;
  hasVariants: boolean;
  variantOptions: Record<string, string[]>;
  variants: SellerProductVariant[];
  status: SellerProductStatus;
  updatedAt: string;
}

export interface ProductImageUpload {
  url: string;
  publicId?: string | null;
}

export interface CreateSellerProductPayload {
  title: string;
  brand?: string;
  categoryId: string;
  description?: string;
  images: ProductImageUpload[];
  specs: Record<string, string>;
  hasVariants: boolean;
  variantOptions: Record<string, string[]>;
  variants: {
    id?: string;
    attrs: Record<string, string>;
    price: number;
    salePrice?: number | null;
    stock: number;
    sku: string;
  }[];
  status: "ACTIVE" | "DRAFT";
}

export interface EditableSellerProduct {
  id: string;
  title: string;
  brand: string;
  categoryId: string;
  description: string;
  images: ProductImageUpload[];
  specs: Record<string, string>;
  hasVariants: boolean;
  variantOptions: Record<string, string[]>;
  variants: {
    id: string;
    attrs: Record<string, string>;
    price: number;
    salePrice: number | null;
    stock: number;
    sku: string;
  }[];
  status: "ACTIVE" | "DRAFT";
}
