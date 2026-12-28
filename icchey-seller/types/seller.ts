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

export type AttributeInputType = "select" | "text";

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
