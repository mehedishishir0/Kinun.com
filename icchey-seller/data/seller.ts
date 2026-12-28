import type { SellerMonthlyStat, SellerRecentOrder } from "@/types/seller";

export const SELLER_REVENUE_SERIES: SellerMonthlyStat[] = [
  { month: "Jul", revenue: 84000, orders: 32 },
  { month: "Aug", revenue: 112000, orders: 45 },
  { month: "Sep", revenue: 96000, orders: 38 },
  { month: "Oct", revenue: 148000, orders: 56 },
  { month: "Nov", revenue: 129000, orders: 49 },
  { month: "Dec", revenue: 174000, orders: 64 },
];

export const SELLER_RECENT_ORDERS: SellerRecentOrder[] = [
  {
    id: "#KS-4108",
    customer: "Arif Rahman",
    date: "Dec 24, 2026",
    items: 1,
    total: 16180,
    status: "Pending",
  },
  {
    id: "#KS-4104",
    customer: "Sadia Karim",
    date: "Dec 23, 2026",
    items: 1,
    total: 13870,
    status: "Processing",
  },
  {
    id: "#KS-4098",
    customer: "Tanvir Hasan",
    date: "Dec 22, 2026",
    items: 3,
    total: 25050,
    status: "Handed to Delivery",
  },
  {
    id: "#KS-4091",
    customer: "Nusrat Jahan",
    date: "Dec 20, 2026",
    items: 1,
    total: 6870,
    status: "Completed",
  },
];
