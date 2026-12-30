"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeftRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Loader2,
  Package,
  Percent,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { useSellerProducts } from "@/components/products/ProductsContext";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import type { SellerProduct } from "@/types/seller";

type CampaignState = "LIVE" | "UPCOMING";
type ItemStatus = "PENDING" | "APPROVED" | "REJECTED";

interface SellerFlashSubmission {
  id: string;
  productId: string;
  productTitle: string;
  imageUrl: string | null;
  originalPrice: number;
  flashPrice: number;
  flashStock: number | null;
  discountPercent: number;
  status: ItemStatus;
  rejectionReason: string | null;
  createdAt: string;
}

interface SellerFlashCampaign {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  minDiscountPercent: number;
  minStock: number;
  maxSlots: number;
  approvedSlotsUsed: number;
  state: CampaignState;
  mySubmissions: SellerFlashSubmission[];
}

const STATE_BADGE: Record<
  CampaignState,
  { label: string; dotClass: string; className: string }
> = {
  LIVE: {
    label: "Live Now",
    dotClass: "bg-success",
    className: "bg-success-container text-success-text",
  },
  UPCOMING: {
    label: "Upcoming",
    dotClass: "bg-accent",
    className: "bg-accent-container text-on-accent-container",
  },
};

const STATUS_BADGE: Record<ItemStatus, { label: string; className: string }> = {
  PENDING: {
    label: "Pending",
    className: "bg-accent-container text-on-accent-container",
  },
  APPROVED: {
    label: "Approved",
    className: "bg-success-container text-success-text",
  },
  REJECTED: {
    label: "Rejected",
    className: "bg-error-container text-error-text",
  },
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getBasePrice(product: SellerProduct): number {
  const prices = product.variants.map((v) => v.price).filter((p) => p > 0);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

function getTotalStock(product: SellerProduct): number {
  return product.variants.reduce((sum, v) => sum + v.stock, 0);
}

function calcFlashPriceFromPercent(regularPrice: number, percent: number): number {
  if (regularPrice <= 0) return 0;
  const raw = Math.floor(regularPrice * (1 - percent / 100));
  return Math.max(1, Math.min(regularPrice - 1, raw));
}

function calcDiscountPercent(regularPrice: number, flashPrice: number): number {
  if (regularPrice <= 0 || flashPrice <= 0 || flashPrice >= regularPrice) {
    return 0;
  }
  return Math.round(((regularPrice - flashPrice) / regularPrice) * 100);
}

function getPresetPercents(minDiscount: number): number[] {
  const candidates = [minDiscount, minDiscount + 5, minDiscount + 10, 25, 35, 50];
  const unique = Array.from(
    new Set(candidates.filter((p) => p >= minDiscount && p <= 85))
  ).sort((a, b) => a - b);
  return unique.slice(0, 5);
}

export function SellerFlashDealsClient() {
  const { products, isLoading: isProductsLoading } = useSellerProducts();
  const [campaigns, setCampaigns] = useState<SellerFlashCampaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    null
  );
  const [submissionFilter, setSubmissionFilter] = useState<"ALL" | ItemStatus>(
    "ALL"
  );

  // Apply studio state
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [discountInput, setDiscountInput] = useState("");
  const [flashPriceInput, setFlashPriceInput] = useState("");
  const [flashStockInput, setFlashStockInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
      window.setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 3500);
    },
    []
  );

  const fetchCampaigns = useCallback(async () => {
    const data = await apiRequest<{ campaigns: SellerFlashCampaign[] }>(
      "/seller/flash-deals/campaigns",
      { method: "GET" }
    );
    return data.campaigns ?? [];
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchCampaigns();
        if (!active) return;
        setCampaigns(list);
        if (list.length > 0) {
          setSelectedCampaignId(list[0].id);
        }
        setLoadError(null);
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof ApiError
            ? err.message
            : "Could not load flash deal campaigns."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchCampaigns]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const list = await fetchCampaigns();
      setCampaigns(list);
      if (
        list.length > 0 &&
        (!selectedCampaignId || !list.some((c) => c.id === selectedCampaignId))
      ) {
        setSelectedCampaignId(list[0].id);
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof ApiError
          ? err.message
          : "Could not refresh flash deal campaigns."
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  // Global KPI stats
  const stats = useMemo(() => {
    const liveCount = campaigns.filter((c) => c.state === "LIVE").length;
    const upcomingCount = campaigns.filter((c) => c.state === "UPCOMING").length;
    let approved = 0;
    let pending = 0;
    for (const c of campaigns) {
      for (const s of c.mySubmissions) {
        if (s.status === "APPROVED") approved += 1;
        else if (s.status === "PENDING") pending += 1;
      }
    }
    return { liveCount, upcomingCount, approved, pending };
  }, [campaigns]);

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedCampaignId) ?? null,
    [campaigns, selectedCampaignId]
  );

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "Active"),
    [products]
  );

  const submittedIds = useMemo(() => {
    if (!selectedCampaign) return new Set<string>();
    return new Set(selectedCampaign.mySubmissions.map((s) => s.productId));
  }, [selectedCampaign]);

  const eligibleProducts = useMemo(() => {
    if (!selectedCampaign) return [];
    const q = productSearch.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (submittedIds.has(p.id)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, productSearch, selectedCampaign, submittedIds]);

  const selectedProduct = useMemo(
    () => activeProducts.find((p) => p.id === selectedProductId) ?? null,
    [activeProducts, selectedProductId]
  );

  // Sync handlers for 2-way auto calculator
  const handleSelectProduct = (product: SellerProduct) => {
    setSelectedProductId(product.id);
    setFormError(null);
    if (!selectedCampaign) return;
    const regularPrice = getBasePrice(product);
    if (regularPrice > 0) {
      const targetPct = selectedCampaign.minDiscountPercent;
      setDiscountInput(String(targetPct));
      setFlashPriceInput(String(calcFlashPriceFromPercent(regularPrice, targetPct)));
    } else {
      setDiscountInput("");
      setFlashPriceInput("");
    }
  };

  const handleDiscountChange = (raw: string) => {
    setDiscountInput(raw);
    setFormError(null);
    if (!selectedProduct) return;
    const regularPrice = getBasePrice(selectedProduct);
    if (raw.trim() === "") {
      setFlashPriceInput("");
      return;
    }
    const pct = Number(raw);
    if (Number.isFinite(pct) && pct > 0 && pct < 100 && regularPrice > 0) {
      setFlashPriceInput(String(calcFlashPriceFromPercent(regularPrice, pct)));
    }
  };

  const handleFlashPriceChange = (raw: string) => {
    setFlashPriceInput(raw);
    setFormError(null);
    if (!selectedProduct) return;
    const regularPrice = getBasePrice(selectedProduct);
    if (raw.trim() === "") {
      setDiscountInput("");
      return;
    }
    const price = Number(raw);
    if (Number.isFinite(price) && price > 0 && regularPrice > 0) {
      setDiscountInput(String(calcDiscountPercent(regularPrice, price)));
    }
  };

  const applyPresetPercent = (pct: number) => {
    if (!selectedProduct) return;
    const regularPrice = getBasePrice(selectedProduct);
    setDiscountInput(String(pct));
    setFlashPriceInput(String(calcFlashPriceFromPercent(regularPrice, pct)));
    setFormError(null);
  };

  const calcPreview = useMemo(() => {
    if (!selectedProduct || !selectedCampaign) return null;
    const regularPrice = getBasePrice(selectedProduct);
    const totalStock = getTotalStock(selectedProduct);
    const maxAllowedPrice = calcFlashPriceFromPercent(
      regularPrice,
      selectedCampaign.minDiscountPercent
    );
    const parsedPrice = Number(flashPriceInput);
    const hasPrice =
      flashPriceInput.trim() !== "" &&
      Number.isFinite(parsedPrice) &&
      parsedPrice > 0;
    const discountPercent = hasPrice
      ? calcDiscountPercent(regularPrice, parsedPrice)
      : 0;
    const savingsAmount =
      hasPrice && parsedPrice < regularPrice ? regularPrice - parsedPrice : 0;
    const meetsDiscount =
      hasPrice &&
      parsedPrice < regularPrice &&
      discountPercent >= selectedCampaign.minDiscountPercent;
    const meetsStock = totalStock >= selectedCampaign.minStock;
    const isEligible = meetsDiscount && meetsStock;

    return {
      regularPrice,
      totalStock,
      maxAllowedPrice,
      parsedPrice: hasPrice ? parsedPrice : null,
      discountPercent,
      savingsAmount,
      meetsDiscount,
      meetsStock,
      isEligible,
    };
  }, [selectedProduct, selectedCampaign, flashPriceInput]);

  const resetApplyForm = () => {
    setProductSearch("");
    setSelectedProductId("");
    setDiscountInput("");
    setFlashPriceInput("");
    setFlashStockInput("");
    setFormError(null);
  };

  const handleSelectCampaign = (campaignId: string) => {
    setSelectedCampaignId(campaignId);
    setSubmissionFilter("ALL");
    setIsApplyOpen(false);
    resetApplyForm();
  };

  const handleApplySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCampaign) return;
    setFormError(null);

    if (!selectedProduct || !calcPreview) {
      setFormError("Please pick one of your active products first.");
      return;
    }
    if (calcPreview.regularPrice <= 0) {
      setFormError("This product does not have a valid regular price.");
      return;
    }
    if (calcPreview.parsedPrice === null) {
      setFormError("Enter a discount percentage or flash price.");
      return;
    }
    if (calcPreview.parsedPrice >= calcPreview.regularPrice) {
      setFormError(
        `Flash price must be lower than regular price (${formatTaka(calcPreview.regularPrice)}).`
      );
      return;
    }
    if (!calcPreview.meetsDiscount) {
      setFormError(
        `Minimum ${selectedCampaign.minDiscountPercent}% discount required (set price to ${formatTaka(calcPreview.maxAllowedPrice)} or lower).`
      );
      return;
    }
    if (!calcPreview.meetsStock) {
      setFormError(
        `This campaign requires at least ${selectedCampaign.minStock} items in stock (current: ${calcPreview.totalStock}).`
      );
      return;
    }

    let flashStock: number | undefined;
    if (flashStockInput.trim() !== "") {
      const parsedStock = Number(flashStockInput);
      if (!Number.isInteger(parsedStock) || parsedStock < 1) {
        setFormError("Flash stock limit must be a positive whole number.");
        return;
      }
      if (parsedStock > calcPreview.totalStock) {
        setFormError(
          `Flash stock limit cannot exceed your available stock (${calcPreview.totalStock}).`
        );
        return;
      }
      flashStock = parsedStock;
    }

    setIsSubmitting(true);
    try {
      await apiRequest(
        `/seller/flash-deals/campaigns/${selectedCampaign.id}/apply`,
        {
          method: "POST",
          body: JSON.stringify({
            productId: selectedProduct.id,
            flashPrice: calcPreview.parsedPrice,
            ...(flashStock !== undefined ? { flashStock } : {}),
          }),
        }
      );
      const list = await fetchCampaigns();
      setCampaigns(list);
      resetApplyForm();
      setIsApplyOpen(false);
      showToast("success", "Product submitted! Waiting for admin approval.");
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Could not submit product for flash deal."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdraw = async (itemId: string) => {
    if (withdrawingId) return;
    setWithdrawingId(itemId);
    try {
      await apiRequest(`/seller/flash-deals/items/${itemId}`, {
        method: "DELETE",
      });
      const list = await fetchCampaigns();
      setCampaigns(list);
      showToast("success", "Submission withdrawn.");
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not withdraw submission."
      );
    } finally {
      setWithdrawingId(null);
    }
  };

  const filteredSubmissions = useMemo(() => {
    if (!selectedCampaign) return [];
    if (submissionFilter === "ALL") return selectedCampaign.mySubmissions;
    return selectedCampaign.mySubmissions.filter(
      (s) => s.status === submissionFilter
    );
  }, [selectedCampaign, submissionFilter]);

  const submissionCounts = useMemo(() => {
    const subs = selectedCampaign?.mySubmissions ?? [];
    return {
      ALL: subs.length,
      PENDING: subs.filter((s) => s.status === "PENDING").length,
      APPROVED: subs.filter((s) => s.status === "APPROVED").length,
      REJECTED: subs.filter((s) => s.status === "REJECTED").length,
    };
  }, [selectedCampaign]);

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Flash Deals
          </h1>
          <span className="border border-border bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-on-surface-muted tabular-nums">
            {campaigns.length}
          </span>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing || isLoading}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Compact Summary Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Live Campaigns
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {stats.liveCount}
          </p>
        </div>
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Upcoming
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {stats.upcomingCount}
          </p>
        </div>
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Approved Deals
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {stats.approved}
          </p>
        </div>
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Pending Review
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {stats.pending}
          </p>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2
            className="h-4 w-4 animate-spin text-primary"
            aria-hidden="true"
          />
          <span>Loading flash deal campaigns...</span>
        </div>
      )}

      {/* Error */}
      {!isLoading && loadError && (
        <div className="flex flex-col items-center gap-3 border border-border bg-surface px-6 py-12 text-center shadow-card">
          <AlertCircle
            className="h-6 w-6 text-error-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="text-[13px] font-medium text-error-text">{loadError}</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !loadError && campaigns.length === 0 && (
        <div className="flex flex-col items-center gap-2 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <span className="flex h-12 w-12 items-center justify-center bg-accent-container text-on-accent-container">
            <Zap className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h2 className="mt-1 text-[16px] font-semibold text-primary">
            No active or upcoming campaigns right now
          </h2>
          <p className="max-w-md text-[13px] text-on-surface-muted">
            When the admin opens a new Flash Deals campaign, it will appear here
            so you can submit your best products.
          </p>
        </div>
      )}

      {/* Main Two-Column Workspace */}
      {!isLoading && !loadError && campaigns.length > 0 && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-start">
          {/* Left: Campaign Selector List */}
          <aside className="flex flex-col gap-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.6px] text-on-surface-muted">
                Open Campaigns ({campaigns.length})
              </h2>
            </div>

            {campaigns.map((camp) => {
              const isSelected = camp.id === selectedCampaignId;
              const badge = STATE_BADGE[camp.state];
              const fillPercent = Math.min(
                100,
                camp.maxSlots > 0
                  ? Math.round((camp.approvedSlotsUsed / camp.maxSlots) * 100)
                  : 0
              );

              return (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => handleSelectCampaign(camp.id)}
                  className={`w-full cursor-pointer border bg-surface p-4 text-left shadow-card transition-colors ${
                    isSelected
                      ? "border-primary bg-surface-subtle/40"
                      : "border-border hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold leading-5 text-primary">
                      {camp.title}
                    </h3>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.4px] ${badge.className}`}
                    >
                      <span className={`h-1.5 w-1.5 ${badge.dotClass}`} />
                      {badge.label}
                    </span>
                  </div>

                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-on-surface-muted tabular-nums">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {formatDateTime(camp.startAt)} —{" "}
                      {formatDateTime(camp.endAt)}
                    </span>
                  </p>

                  {/* Slot Progress */}
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-on-surface-muted">Slots filled</span>
                      <span className="font-semibold text-primary">
                        {camp.approvedSlotsUsed}/{camp.maxSlots}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-subtle">
                      <div
                        className={`h-full transition-all duration-300 ${
                          fillPercent >= 100 ? "bg-error" : "bg-primary"
                        }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                    <span className="border border-border bg-background px-2 py-0.5 font-medium text-primary">
                      Min {camp.minDiscountPercent}% off
                    </span>
                    <span className="border border-border bg-background px-2 py-0.5 font-medium text-on-surface-muted">
                      Stock ≥ {camp.minStock}
                    </span>
                    {camp.mySubmissions.length > 0 && (
                      <span className="ml-auto bg-primary px-2 py-0.5 font-semibold text-on-primary">
                        {camp.mySubmissions.length} applied
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right: Selected Campaign Workspace */}
          {selectedCampaign && (
            <section className="flex flex-col border border-border bg-surface shadow-card">
              {/* Spotlight Header */}
              <div className="border-b border-border p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-primary">
                        {selectedCampaign.title}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.4px] ${STATE_BADGE[selectedCampaign.state].className}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 ${STATE_BADGE[selectedCampaign.state].dotClass}`}
                        />
                        {STATE_BADGE[selectedCampaign.state].label}
                      </span>
                    </div>
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] text-on-surface-muted tabular-nums">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Runs {formatDateTime(selectedCampaign.startAt)} to{" "}
                        {formatDateTime(selectedCampaign.endAt)}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isApplyOpen) {
                        setIsApplyOpen(false);
                        resetApplyForm();
                      } else {
                        setIsApplyOpen(true);
                      }
                    }}
                    className={`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 px-4 text-[13px] font-semibold transition-colors ${
                      isApplyOpen
                        ? "border border-border-strong bg-surface text-primary hover:border-primary"
                        : "bg-primary text-on-primary hover:bg-primary-hover"
                    }`}
                  >
                    {isApplyOpen ? (
                      <>
                        <X className="h-4 w-4" strokeWidth={1.75} />
                        <span>Close Form</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" strokeWidth={1.75} />
                        <span>Apply Product</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Requirement Cards */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="border border-border bg-surface p-3.5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                      <Percent className="h-3.5 w-3.5 text-accent" />
                      <span>Minimum Discount</span>
                    </div>
                    <p className="mt-1.5 text-[20px] font-semibold text-primary tabular-nums">
                      {selectedCampaign.minDiscountPercent}% OFF
                    </p>
                  </div>
                  <div className="border border-border bg-surface p-3.5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                      <Package className="h-3.5 w-3.5 text-accent" />
                      <span>Minimum Stock</span>
                    </div>
                    <p className="mt-1.5 text-[20px] font-semibold text-primary tabular-nums">
                      {selectedCampaign.minStock} pcs
                    </p>
                  </div>
                  <div className="border border-border bg-surface p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="h-3.5 w-3.5 text-accent" />
                        <span>Homepage Slots</span>
                      </span>
                      <span className="text-primary tabular-nums">
                        {Math.max(
                          0,
                          selectedCampaign.maxSlots -
                            selectedCampaign.approvedSlotsUsed
                        )}{" "}
                        left
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-[20px] font-semibold text-primary">
                        {selectedCampaign.approvedSlotsUsed}
                      </span>
                      <span className="text-[13px] text-on-surface-muted">
                        / {selectedCampaign.maxSlots} approved
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full bg-surface-subtle">
                      <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            selectedCampaign.maxSlots > 0
                              ? Math.round(
                                  (selectedCampaign.approvedSlotsUsed /
                                    selectedCampaign.maxSlots) *
                                    100
                                )
                              : 0
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Apply Product Studio */}
              {isApplyOpen && (
                <form
                  onSubmit={handleApplySubmit}
                  className="border-b border-border bg-surface-subtle/35 p-5 sm:p-6"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[15px] font-semibold text-primary">
                        Step 1: Choose an Active Product
                      </h3>
                      <p className="text-[12px] text-on-surface-muted">
                        Selecting a product auto-calculates the minimum allowed
                        flash price.
                      </p>
                    </div>
                  </div>

                  {isProductsLoading ? (
                    <div className="flex items-center gap-2 py-6 text-[13px] text-on-surface-muted">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading your products...</span>
                    </div>
                  ) : activeProducts.length === 0 ? (
                    <div className="border border-dashed border-border bg-surface p-5 text-[13px] text-on-surface-muted">
                      You don&apos;t have any active products yet.{" "}
                      <Link
                        href="/products/new"
                        className="font-semibold text-primary underline underline-offset-2"
                      >
                        Create a product
                      </Link>{" "}
                      first to apply for Flash Deals.
                    </div>
                  ) : (
                    <>
                      {/* Product Search */}
                      <div className="mb-3 flex h-10 items-center border border-border-strong bg-surface px-3 focus-within:border-primary">
                        <Search className="h-4 w-4 text-on-surface-muted" />
                        <input
                          type="text"
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          placeholder="Search your active products by name or category..."
                          className="h-full flex-1 bg-transparent px-2.5 text-[13px] text-on-surface focus:outline-none"
                        />
                      </div>

                      {eligibleProducts.length === 0 ? (
                        <div className="border border-dashed border-border bg-surface p-4 text-center text-[13px] text-on-surface-muted">
                          No matching unsubmitted products found.
                        </div>
                      ) : (
                        <div className="grid max-h-[240px] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
                          {eligibleProducts.map((product) => {
                            const regPrice = getBasePrice(product);
                            const stock = getTotalStock(product);
                            const isPicked = selectedProductId === product.id;
                            const lowStock = stock < selectedCampaign.minStock;
                            return (
                              <button
                                key={product.id}
                                type="button"
                                onClick={() => handleSelectProduct(product)}
                                className={`flex cursor-pointer items-center gap-3 border p-2.5 text-left transition-colors ${
                                  isPicked
                                    ? "border-primary bg-primary-container/40"
                                    : "border-border bg-surface hover:border-border-strong"
                                }`}
                              >
                                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                                  {product.images[0] ? (
                                    <Image
                                      src={product.images[0]}
                                      alt={product.title}
                                      fill
                                      unoptimized
                                      sizes="48px"
                                      className="object-cover"
                                    />
                                  ) : (
                                    <Package className="h-4 w-4 text-on-surface-muted" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-[13px] font-semibold text-primary">
                                    {product.title}
                                  </p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-on-surface-muted tabular-nums">
                                    <span className="font-semibold text-primary">
                                      {formatTaka(regPrice)}
                                    </span>
                                    <span>&middot;</span>
                                    <span
                                      className={
                                        lowStock
                                          ? "font-medium text-error-text"
                                          : ""
                                      }
                                    >
                                      Stock: {stock}
                                    </span>
                                  </div>
                                </div>
                                {isPicked && (
                                  <Check className="h-4 w-4 shrink-0 text-primary" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Step 2: Two-Way Auto-Calculator */}
                      {selectedProduct && calcPreview && (
                        <div className="mt-5 border border-border bg-surface p-4 sm:p-5">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-[15px] font-semibold text-primary">
                              Step 2: Set Discount &amp; Auto-Calculate Price
                            </h3>
                            <button
                              type="button"
                              onClick={() =>
                                applyPresetPercent(
                                  selectedCampaign.minDiscountPercent
                                )
                              }
                              className="cursor-pointer border border-border-strong bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:border-primary tabular-nums"
                            >
                              Auto-fill min:{" "}
                              {formatTaka(calcPreview.maxAllowedPrice)} (
                              {selectedCampaign.minDiscountPercent}% off)
                            </button>
                          </div>

                          {/* Quick Preset Buttons */}
                          <div className="mb-4 flex flex-wrap items-center gap-2">
                            <span className="text-[12px] font-medium text-on-surface-muted">
                              Quick presets:
                            </span>
                            {getPresetPercents(
                              selectedCampaign.minDiscountPercent
                            ).map((pct) => {
                              const isActivePct =
                                calcPreview.discountPercent === pct &&
                                discountInput === String(pct);
                              return (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() => applyPresetPercent(pct)}
                                  className={`cursor-pointer border px-2.5 py-1 text-[12px] font-semibold tabular-nums transition-colors ${
                                    isActivePct
                                      ? "border-primary bg-primary text-on-primary"
                                      : "border-border-strong bg-background text-primary hover:border-primary"
                                  }`}
                                >
                                  {pct === selectedCampaign.minDiscountPercent
                                    ? `Min (${pct}%)`
                                    : `${pct}% OFF`}
                                </button>
                              );
                            })}
                          </div>

                          {/* Synced Discount % ↔ Flash Price Inputs */}
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr_1fr] md:items-end">
                            <div>
                              <label
                                htmlFor="seller-flash-percent"
                                className="mb-1.5 block text-[12px] font-semibold text-primary"
                              >
                                Discount (%)
                              </label>
                              <div className="flex h-11 items-center border border-border-strong bg-surface focus-within:border-primary">
                                <input
                                  id="seller-flash-percent"
                                  type="number"
                                  min={1}
                                  max={90}
                                  step="1"
                                  value={discountInput}
                                  onChange={(e) =>
                                    handleDiscountChange(e.target.value)
                                  }
                                  placeholder={String(
                                    selectedCampaign.minDiscountPercent
                                  )}
                                  className="h-full w-full bg-transparent px-3 text-[15px] font-semibold text-primary tabular-nums focus:outline-none"
                                />
                                <span className="flex h-full items-center border-l border-border bg-surface-subtle px-3 text-[13px] font-semibold text-on-surface-muted">
                                  %
                                </span>
                              </div>
                            </div>

                            <div className="hidden h-11 items-center justify-center text-on-surface-muted md:flex">
                              <ArrowLeftRight className="h-4 w-4" />
                            </div>

                            <div>
                              <label
                                htmlFor="seller-flash-price"
                                className="mb-1.5 block text-[12px] font-semibold text-primary"
                              >
                                Flash Price (৳)
                              </label>
                              <div className="flex h-11 items-center border border-border-strong bg-surface focus-within:border-primary">
                                <span className="flex h-full items-center border-r border-border bg-surface-subtle px-3 text-[13px] font-semibold text-on-surface-muted">
                                  ৳
                                </span>
                                <input
                                  id="seller-flash-price"
                                  type="number"
                                  min={1}
                                  step="1"
                                  value={flashPriceInput}
                                  onChange={(e) =>
                                    handleFlashPriceChange(e.target.value)
                                  }
                                  placeholder={String(
                                    calcPreview.maxAllowedPrice
                                  )}
                                  className="h-full w-full bg-transparent px-3 text-[15px] font-semibold text-primary tabular-nums focus:outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor="seller-flash-stock"
                                className="mb-1.5 block text-[12px] font-semibold text-primary"
                              >
                                Deal Stock Limit{" "}
                                <span className="font-normal text-on-surface-muted">
                                  (optional)
                                </span>
                              </label>
                              <input
                                id="seller-flash-stock"
                                type="number"
                                min={1}
                                max={calcPreview.totalStock}
                                step="1"
                                value={flashStockInput}
                                onChange={(e) => {
                                  setFlashStockInput(e.target.value);
                                  setFormError(null);
                                }}
                                placeholder={`All (${calcPreview.totalStock})`}
                                className="h-11 w-full border border-border-strong bg-surface px-3 text-[14px] text-primary tabular-nums focus:border-primary focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Live Pricing Summary Card */}
                          <div className="mt-4 grid grid-cols-1 gap-3 border border-border bg-background p-4 sm:grid-cols-4 sm:items-center">
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-[0.4px] text-on-surface-muted">
                                Regular Price
                              </p>
                              <p className="mt-0.5 text-[16px] font-medium text-on-surface-muted line-through tabular-nums">
                                {formatTaka(calcPreview.regularPrice)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-[0.4px] text-on-surface-muted">
                                Flash Deal Price
                              </p>
                              <p className="mt-0.5 text-[20px] font-semibold text-primary tabular-nums">
                                {calcPreview.parsedPrice !== null
                                  ? formatTaka(calcPreview.parsedPrice)
                                  : "—"}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-[0.4px] text-on-surface-muted">
                                Customer Saves
                              </p>
                              <p className="mt-0.5 text-[15px] font-semibold text-error-text tabular-nums">
                                {calcPreview.savingsAmount > 0
                                  ? `${formatTaka(calcPreview.savingsAmount)} (${calcPreview.discountPercent}% OFF)`
                                  : "—"}
                              </p>
                            </div>
                            <div className="flex sm:justify-end">
                              {calcPreview.parsedPrice === null ? (
                                <span className="border border-border bg-surface px-3 py-1.5 text-[12px] font-medium text-on-surface-muted">
                                  Enter discount %
                                </span>
                              ) : calcPreview.isEligible ? (
                                <span className="inline-flex items-center gap-1.5 bg-success-container px-3 py-1.5 text-[12px] font-semibold text-success-text">
                                  <CheckCircle2 className="h-4 w-4" />
                                  Eligible!
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 bg-error-container px-3 py-1.5 text-[12px] font-semibold text-error-text">
                                  <XCircle className="h-4 w-4" />
                                  {!calcPreview.meetsStock
                                    ? `Need ${selectedCampaign.minStock}+ stock`
                                    : `Need ≥ ${selectedCampaign.minDiscountPercent}% off`}
                                </span>
                              )}
                            </div>
                          </div>

                          {formError && (
                            <p className="mt-3 flex items-center gap-1.5 border border-error/25 bg-error-container px-3 py-2 text-[12px] font-medium text-error-text">
                              <AlertCircle className="h-4 w-4 shrink-0" />
                              <span>{formError}</span>
                            </p>
                          )}

                          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                resetApplyForm();
                                setIsApplyOpen(false);
                              }}
                              className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isSubmitting || !calcPreview.isEligible}
                              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isSubmitting ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Zap className="h-4 w-4 text-accent" />
                              )}
                              <span>
                                {isSubmitting
                                  ? "Submitting..."
                                  : "Submit for Review"}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </form>
              )}

              {/* My Submissions Section */}
              <div className="p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-[14px] font-semibold text-primary">
                    My Submissions in this Campaign
                  </h3>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map(
                      (tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setSubmissionFilter(tab)}
                          className={`cursor-pointer border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                            submissionFilter === tab
                              ? "border-primary bg-primary text-on-primary"
                              : "border-border bg-background text-on-surface-muted hover:border-primary"
                          }`}
                        >
                          {tab === "ALL"
                            ? "All"
                            : tab === "PENDING"
                              ? "Pending"
                              : tab === "APPROVED"
                                ? "Approved"
                                : "Rejected"}{" "}
                          ({submissionCounts[tab]})
                        </button>
                      )
                    )}
                  </div>
                </div>

                {filteredSubmissions.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 border border-dashed border-border bg-background/60 px-6 py-10 text-center">
                    <Package
                      className="h-7 w-7 text-on-surface-muted"
                      strokeWidth={1.5}
                    />
                    <p className="text-[13px] font-medium text-primary">
                      {submissionFilter === "ALL"
                        ? "You haven't submitted any products here yet."
                        : "No submissions match this filter."}
                    </p>
                    {submissionFilter === "ALL" && !isApplyOpen && (
                      <button
                        type="button"
                        onClick={() => setIsApplyOpen(true)}
                        className="mt-1 inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Apply Your First Product</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-border border border-border">
                    {filteredSubmissions.map((sub) => {
                      const badge = STATUS_BADGE[sub.status];
                      return (
                        <article
                          key={sub.id}
                          className="flex flex-col gap-3 bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                              {sub.imageUrl ? (
                                <Image
                                  src={sub.imageUrl}
                                  alt={sub.productTitle}
                                  fill
                                  unoptimized
                                  sizes="56px"
                                  className="object-cover"
                                />
                              ) : (
                                <Package
                                  className="h-5 w-5 text-on-surface-muted"
                                  strokeWidth={1.5}
                                />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-semibold text-primary">
                                {sub.productTitle}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] tabular-nums">
                                <span className="text-[14px] font-semibold text-primary">
                                  {formatTaka(sub.flashPrice)}
                                </span>
                                <span className="text-on-surface-muted line-through">
                                  {formatTaka(sub.originalPrice)}
                                </span>
                                <span className="bg-error-container px-1.5 py-0.5 text-[11px] font-semibold text-error-text">
                                  -{sub.discountPercent}%
                                </span>
                                {sub.flashStock !== null && (
                                  <span className="border border-border bg-background px-1.5 py-0.5 text-[11px] text-on-surface-muted">
                                    Cap: {sub.flashStock} pcs
                                  </span>
                                )}
                              </div>
                              {sub.status === "REJECTED" &&
                                sub.rejectionReason && (
                                  <p className="mt-2 border border-error/20 bg-error-container px-2.5 py-1.5 text-[12px] text-error-text">
                                    <strong>Admin note:</strong>{" "}
                                    {sub.rejectionReason}
                                  </p>
                                )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                            <span
                              className={`px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                            {sub.status === "PENDING" && (
                              <button
                                type="button"
                                onClick={() => void handleWithdraw(sub.id)}
                                disabled={withdrawingId === sub.id}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border-strong bg-surface px-2.5 text-[12px] font-medium text-error-text transition-colors hover:border-error hover:bg-error-container disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {withdrawingId === sub.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                                <span>Withdraw</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 border px-4 py-3 text-[13px] font-medium shadow-card-hover ${
            toast.type === "success"
              ? "border-primary bg-primary text-on-primary"
              : "border-error/30 bg-error-container text-error-text"
          }`}
        >
          {toast.type === "success" ? (
            <Check className="h-4 w-4 text-accent" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
