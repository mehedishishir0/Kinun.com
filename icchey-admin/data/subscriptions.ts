import type { AdminSubscriptionPlan } from "@/types/admin";

export const INITIAL_SUBSCRIPTION_PLANS: AdminSubscriptionPlan[] = [
  {
    id: "starter",
    name: "Starter Plan",
    tierLabel: "Basic",
    tierTone: "neutral",
    dailyAds: 1,
    dailyRate: 30,
    features: [
      "Post 1 Hero Ad per day",
      "Homepage Hero Banner slot",
      "Custom days (e.g. 5 days = ৳150)",
    ],
    activeSubscribers: 18,
    active: true,
  },
  {
    id: "growth",
    name: "Growth Premium",
    tierLabel: "Popular",
    tierTone: "primary",
    dailyAds: 3,
    dailyRate: 50,
    features: [
      "Post up to 3 Hero Ads per day",
      "Priority Homepage rotation",
      "Custom days (e.g. 5 days = ৳250)",
    ],
    activeSubscribers: 27,
    active: true,
  },
  {
    id: "pro",
    name: "Pro Premium",
    tierLabel: "Premium Max",
    tierTone: "accent",
    dailyAds: 5,
    dailyRate: 70,
    features: [
      "Post up to 5 Hero Ads per day",
      "Top Hero Slot + Flash Tag",
      "Custom days (e.g. 5 days = ৳350)",
    ],
    activeSubscribers: 11,
    active: true,
  },
];
