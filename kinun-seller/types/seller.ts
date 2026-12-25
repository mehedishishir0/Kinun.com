export type SellerOrderStatus = "Pending" | "Processing" | "Shipped" | "Delivered";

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
