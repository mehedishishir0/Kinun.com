export type AccountOrderStatus =
  | "Delivered"
  | "Shipped"
  | "Processing"
  | "Cancelled";

export interface AccountOrderItem {
  title: string;
  image: string;
  qty: number;
  price: number;
}

export interface AccountOrder {
  id: string;
  date: string;
  seller: string;
  total: number;
  status: AccountOrderStatus;
  payment: string;
  address: string;
  items: AccountOrderItem[];
}

export const ACCOUNT_ORDERS: AccountOrder[] = [
  {
    id: "#VM-2048",
    date: "Dec 21, 2026",
    seller: "Nordic Audio Official",
    total: 17900,
    status: "Shipped",
    payment: "bKash",
    address: "House 14, Road 7, Dhanmondi, Dhaka",
    items: [
      {
        title: "Studio Wireless ANC Headphones",
        image: "/images/pdp-headphones-front.jpg",
        qty: 1,
        price: 17900,
      },
    ],
  },
  {
    id: "#VM-2039",
    date: "Dec 14, 2026",
    seller: "Atelier Loom",
    total: 13800,
    status: "Processing",
    payment: "Cash on Delivery",
    address: "House 14, Road 7, Dhanmondi, Dhaka",
    items: [
      {
        title: "Merino Wool-Blend Overshirt",
        image: "/images/product-wool-overshirt.jpg",
        qty: 1,
        price: 13800,
      },
    ],
  },
  {
    id: "#VM-2017",
    date: "Nov 29, 2026",
    seller: "Veloce Direct",
    total: 24500,
    status: "Delivered",
    payment: "Visa",
    address: "Level 6, Banani Road 11, Dhaka",
    items: [
      {
        title: "Wireless Keychron Pro Keyboard",
        image: "/images/product-keychron-keyboard.jpg",
        qty: 1,
        price: 8900,
      },
      {
        title: "Opal Sphere LED Desk Lamp",
        image: "/images/product-desk-lamp.jpg",
        qty: 1,
        price: 7600,
      },
      {
        title: "Botanical Skincare Essentials Set",
        image: "/images/products-hd/beauty-2.jpg",
        qty: 1,
        price: 2450,
      },
    ],
  },
  {
    id: "#VM-1994",
    date: "Nov 12, 2026",
    seller: "OpticHub Official",
    total: 6800,
    status: "Delivered",
    payment: "Nagad",
    address: "House 14, Road 7, Dhanmondi, Dhaka",
    items: [
      {
        title: "Acetate Polarized Sunglasses",
        image: "/images/product-sunglasses.jpg",
        qty: 1,
        price: 6800,
      },
    ],
  },
  {
    id: "#VM-1962",
    date: "Oct 24, 2026",
    seller: "Kinetix Carry",
    total: 9400,
    status: "Cancelled",
    payment: "Mastercard",
    address: "Level 6, Banani Road 11, Dhaka",
    items: [
      {
        title: "Transit 22L Commuter Backpack",
        image: "/images/product-commuter-backpack.jpg",
        qty: 1,
        price: 9400,
      },
    ],
  },
];

export interface AccountReview {
  id: string;
  productSlug: string;
  productTitle: string;
  productImage: string;
  seller: string;
  rating: number;
  date: string;
  comment: string;
}

export const INITIAL_REVIEWS: AccountReview[] = [
  {
    id: "rev-1",
    productSlug: "studio-anc-headphones",
    productTitle: "Studio Wireless ANC Headphones",
    productImage: "/images/pdp-headphones-front.jpg",
    seller: "Nordic Audio Official",
    rating: 5,
    date: "Dec 2, 2026",
    comment: "Clean sound and solid noise cancellation. Delivery was fast.",
  },
  {
    id: "rev-2",
    productSlug: "acetate-polarized-sunglasses",
    productTitle: "Acetate Polarized Sunglasses",
    productImage: "/images/product-sunglasses.jpg",
    seller: "OpticHub Official",
    rating: 4,
    date: "Nov 18, 2026",
    comment: "Good frame build and lens clarity for daily outdoor use.",
  },
  {
    id: "rev-3",
    productSlug: "opal-sphere-desk-lamp",
    productTitle: "Opal Sphere LED Desk Lamp",
    productImage: "/images/product-desk-lamp.jpg",
    seller: "Veloce Direct",
    rating: 5,
    date: "Oct 30, 2026",
    comment: "Warm soft light and heavy base. Fits the desk nicely.",
  },
];

export interface ChatMessage {
  id: string;
  sender: "user" | "seller";
  text: string;
  time: string;
}

export interface ConversationThread {
  id: string;
  seller: string;
  initials: string;
  orderRef: string;
  lastTime: string;
  unread: boolean;
  messages: ChatMessage[];
}

export const INITIAL_THREADS: ConversationThread[] = [
  {
    id: "t-1",
    seller: "Nordic Audio Official",
    initials: "NA",
    orderRef: "#VM-2048",
    lastTime: "10:24 AM",
    unread: true,
    messages: [
      {
        id: "m-1",
        sender: "user",
        text: "When will order #VM-2048 arrive in Dhanmondi?",
        time: "10:12 AM",
      },
      {
        id: "m-2",
        sender: "seller",
        text: "It is out for delivery and should reach you before 6 PM today.",
        time: "10:24 AM",
      },
    ],
  },
  {
    id: "t-2",
    seller: "Atelier Loom",
    initials: "AL",
    orderRef: "#VM-2039",
    lastTime: "Yesterday",
    unread: false,
    messages: [
      {
        id: "m-3",
        sender: "user",
        text: "Is the Merino Overshirt true to size?",
        time: "Yesterday",
      },
      {
        id: "m-4",
        sender: "seller",
        text: "Yes, regular tailored fit. Size M works best for 38–40 chest.",
        time: "Yesterday",
      },
    ],
  },
  {
    id: "t-3",
    seller: "Kinetix Carry",
    initials: "KC",
    orderRef: "#VM-1962",
    lastTime: "Oct 25",
    unread: false,
    messages: [
      {
        id: "m-5",
        sender: "seller",
        text: "Your cancellation for #VM-1962 has been processed.",
        time: "Oct 25",
      },
    ],
  },
];

export interface SavedAddress {
  id: string;
  label: "Home" | "Office" | "Other";
  recipient: string;
  phone: string;
  area: string;
  street: string;
  city: string;
  isDefault: boolean;
}

export const INITIAL_ADDRESSES: SavedAddress[] = [
  {
    id: "addr-1",
    label: "Home",
    recipient: "Arif Rahman",
    phone: "01712345678",
    street: "House 14, Road 7",
    area: "Dhanmondi",
    city: "Dhaka",
    isDefault: true,
  },
  {
    id: "addr-2",
    label: "Office",
    recipient: "Arif Rahman",
    phone: "01712345678",
    street: "Level 6, Block C, Road 11",
    area: "Banani",
    city: "Dhaka",
    isDefault: false,
  },
];

export interface AccountNotification {
  id: string;
  title: string;
  time: string;
  category: "order" | "message" | "account";
  unread: boolean;
  href: string;
}

export const INITIAL_NOTIFICATIONS: AccountNotification[] = [
  {
    id: "n-1",
    title: "Order #VM-2048 is out for delivery",
    time: "18 min ago",
    category: "order",
    unread: true,
    href: "/account/orders",
  },
  {
    id: "n-2",
    title: "New reply from Nordic Audio Official",
    time: "1 hr ago",
    category: "message",
    unread: true,
    href: "/account/messages",
  },
  {
    id: "n-3",
    title: "Order #VM-2039 is being packed",
    time: "Yesterday",
    category: "order",
    unread: false,
    href: "/account/orders",
  },
  {
    id: "n-4",
    title: "Order #VM-2017 delivered",
    time: "Nov 29",
    category: "order",
    unread: false,
    href: "/account/orders",
  },
  {
    id: "n-5",
    title: "Password updated successfully",
    time: "Nov 14",
    category: "account",
    unread: false,
    href: "/account/settings",
  },
];
