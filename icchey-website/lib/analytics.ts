declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      push?: (...args: unknown[]) => void;
      loaded?: boolean;
      version?: string;
    };
    _fbq?: unknown;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() ?? "";

export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_ID?.trim() ?? "";

const CURRENCY = "BDT";

export function parseTakaAmount(input: string | number | undefined): number {
  if (typeof input === "number") return Number.isFinite(input) ? input : 0;
  if (!input) return 0;
  const cleaned = input.replace(/[^0-9.]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function callFbq(...args: unknown[]) {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.fbq === "function") {
      window.fbq(...args);
      return;
    }
    // Retry briefly if an early event fires before the Meta Pixel script initializes
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (typeof window.fbq === "function") {
        window.clearInterval(timer);
        window.fbq(...args);
      } else if (attempts >= 20) {
        window.clearInterval(timer);
      }
    }, 150);
  } catch {
    // never let analytics break user flows
  }
}

function callGtag(...args: unknown[]) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  try {
    window.gtag(...args);
  } catch {
    // never let analytics break user flows
  }
}

export function trackPageView(pagePath?: string) {
  if (META_PIXEL_ID) {
    callFbq("track", "PageView");
  }
  if (GA_MEASUREMENT_ID && pagePath) {
    callGtag("config", GA_MEASUREMENT_ID, { page_path: pagePath });
  }
}

export function trackViewContent(params: {
  id: string;
  name: string;
  category?: string;
  price?: number;
}) {
  const value = Math.max(0, Number(params.price ?? 0));
  if (META_PIXEL_ID) {
    callFbq("track", "ViewContent", {
      content_ids: [params.id],
      content_name: params.name,
      content_category: params.category || undefined,
      content_type: "product",
      value,
      currency: CURRENCY,
    });
  }
  if (GA_MEASUREMENT_ID) {
    callGtag("event", "view_item", {
      currency: CURRENCY,
      value,
      items: [
        {
          item_id: params.id,
          item_name: params.name,
          item_category: params.category || undefined,
          price: value,
        },
      ],
    });
  }
}

export function trackAddToCart(params: {
  id: string;
  name: string;
  category?: string;
  price?: number;
  quantity?: number;
}) {
  const qty = Math.max(1, Math.round(params.quantity ?? 1));
  const unitPrice = Math.max(0, Number(params.price ?? 0));
  const totalValue = unitPrice * qty;

  if (META_PIXEL_ID) {
    callFbq("track", "AddToCart", {
      content_ids: [params.id],
      content_name: params.name,
      content_type: "product",
      value: totalValue,
      currency: CURRENCY,
    });
  }
  if (GA_MEASUREMENT_ID) {
    callGtag("event", "add_to_cart", {
      currency: CURRENCY,
      value: totalValue,
      items: [
        {
          item_id: params.id,
          item_name: params.name,
          item_category: params.category || undefined,
          price: unitPrice,
          quantity: qty,
        },
      ],
    });
  }
}

export function trackInitiateCheckout(params: {
  value: number;
  numItems: number;
  items: Array<{ id: string; name: string; price: number; quantity: number }>;
}) {
  const value = Math.max(0, Number(params.value ?? 0));
  if (META_PIXEL_ID) {
    callFbq("track", "InitiateCheckout", {
      content_ids: params.items.map((item) => item.id),
      content_type: "product",
      num_items: params.numItems,
      value,
      currency: CURRENCY,
    });
  }
  if (GA_MEASUREMENT_ID) {
    callGtag("event", "begin_checkout", {
      currency: CURRENCY,
      value,
      items: params.items.map((item) => ({
        item_id: item.id,
        item_name: item.name,
        price: item.price,
        quantity: item.quantity,
      })),
    });
  }
}

export function trackPurchase(params: {
  orderCode: string;
  value: number;
  numItems?: number;
}) {
  if (!params.orderCode) return;

  // Prevent duplicate Purchase firing when the user refreshes the success page
  const dedupeKey = `icchey_purchase_tracked_${params.orderCode}`;
  try {
    if (window.sessionStorage.getItem(dedupeKey) === "1") return;
    window.sessionStorage.setItem(dedupeKey, "1");
  } catch {
    // proceed without sessionStorage dedupe in restricted contexts
  }

  const value = Math.max(0, Number(params.value ?? 0));
  if (META_PIXEL_ID) {
    callFbq(
      "track",
      "Purchase",
      {
        value,
        currency: CURRENCY,
        content_type: "product",
        num_items: params.numItems ?? 1,
      },
      { eventID: params.orderCode }
    );
  }
  if (GA_MEASUREMENT_ID) {
    callGtag("event", "purchase", {
      transaction_id: params.orderCode,
      currency: CURRENCY,
      value,
    });
  }
}
