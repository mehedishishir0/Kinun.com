import type {
  AdminMonthlyStat,
  AdminPendingItem,
  AdminRecentOrder,
} from "@/types/admin";

export const ADMIN_GMV_SERIES: AdminMonthlyStat[] = [
  { month: "Jul", gmv: 420000, orders: 148 },
  { month: "Aug", gmv: 560000, orders: 196 },
  { month: "Sep", gmv: 510000, orders: 182 },
  { month: "Oct", gmv: 740000, orders: 264 },
  { month: "Nov", gmv: 690000, orders: 241 },
  { month: "Dec", gmv: 890000, orders: 318 },
];

export const ADMIN_RECENT_ORDERS: AdminRecentOrder[] = [
  {
    id: "#KS-4108",
    customer: "Arif Rahman",
    seller: "Nordic Audio Official",
    date: "Dec 24, 2026",
    total: 16180,
    status: "Pending",
  },
  {
    id: "#KS-4104",
    customer: "Sadia Karim",
    seller: "Atelier Loom",
    date: "Dec 23, 2026",
    total: 13870,
    status: "Processing",
  },
  {
    id: "#KS-4098",
    customer: "Tanvir Hasan",
    seller: "Nordic Audio Official",
    date: "Dec 22, 2026",
    total: 25050,
    status: "Handed to Delivery",
  },
  {
    id: "#KS-4091",
    customer: "Nusrat Jahan",
    seller: "OpticHub Official",
    date: "Dec 20, 2026",
    total: 6870,
    status: "Completed",
  },
];

export const ADMIN_PENDING_APPROVALS: AdminPendingItem[] = [
  {
    id: "pa-1",
    type: "Seller",
    title: "Crafted Leather BD requested verification",
    time: "14 min ago",
  },
  {
    id: "pa-2",
    type: "Hero Ad",
    title: "Nordic Audio submitted a homepage banner",
    time: "42 min ago",
  },
  {
    id: "pa-3",
    type: "Support",
    title: "Arif Rahman requested live admin chat",
    time: "1 hr ago",
  },
];
