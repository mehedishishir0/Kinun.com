"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import {
  AlertCircle,
  ArrowLeftRight,
  CalendarClock,
  Check,
  Loader2,
  Package,
  Pause,
  Percent,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatTaka } from "@/lib/format";
import type { AdminProduct } from "@/types/admin";

type CampaignState = "LIVE" | "UPCOMING" | "ENDED" | "DISABLED";
type ItemStatus = "PENDING" | "APPROVED" | "REJECTED";

interface ApiFlashCampaign {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  minDiscountPercent: number;
  minStock: number;
  maxSlots: number;
  isActive: boolean;
  state: CampaignState;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalItems: number;
}

interface ApiFlashDealItem {
  id: string;
  campaignId: string;
  productId: string;
  productTitle: string;
  imageUrl: string | null;
  storeName: string;
  originalPrice: number;
  flashPrice: number;
  flashStock: number | null;
  totalStock: number;
  discountPercent: number;
  sortOrder: number;
  status: ItemStatus;
  rejectionReason: string | null;
  submittedByAdmin: boolean;
}

const STATE_BADGE: Record<
  CampaignState,
  { label: string; dotClass: string; className: string }
> = {
  LIVE: {
    label: "Live",
    dotClass: "bg-success",
    className: "bg-success-container text-success-text",
  },
  UPCOMING: {
    label: "Upcoming",
    dotClass: "bg-accent",
    className: "bg-accent-container text-on-accent-container",
  },
  ENDED: {
    label: "Ended",
    dotClass: "bg-on-surface-muted",
    className: "bg-surface-subtle text-on-surface-muted border border-border",
  },
  DISABLED: {
    label: "Paused",
    dotClass: "bg-error",
    className: "bg-error-container text-error-text",
  },
};

const ITEM_BADGE: Record<ItemStatus, { label: string; className: string }> = {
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

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getBasePrice(product: AdminProduct): number {
  const prices = product.variants.map((v) => v.price).filter((p) => p > 0);
  return prices.length > 0 ? Math.min(...prices) : 0;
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

export function AdminFlashDealsClient() {
  const [campaigns, setCampaigns] = useState<ApiFlashCampaign[]>([]);
  const [allProducts, setAllProducts] = useState<AdminProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Selected campaign & items
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    null
  );
  const [items, setItems] = useState<ApiFlashDealItem[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [itemTab, setItemTab] = useState<"ALL" | ItemStatus>("ALL");

  // Create campaign form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [startAt, setStartAt] = useState(() => toLocalDateTimeInput(new Date()));
  const [endAt, setEndAt] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000))
  );
  const [minDiscountPercent, setMinDiscountPercent] = useState("10");
  const [minStock, setMinStock] = useState("5");
  const [maxSlots, setMaxSlots] = useState("12");
  const [isCreating, setIsCreating] = useState(false);

  // Add product directly (Admin) with 2-way calculator
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [pickProductId, setPickProductId] = useState("");
  const [pickDiscountPct, setPickDiscountPct] = useState("");
  const [pickFlashPrice, setPickFlashPrice] = useState("");
  const [pickSortOrder, setPickSortOrder] = useState("0");
  const [isAddingItem, setIsAddingItem] = useState(false);

  // Modals
  const [rejectTarget, setRejectTarget] = useState<ApiFlashDealItem | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ApiFlashCampaign | null>(
    null
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadCampaigns = useCallback(async () => {
    const [campRes, prodRes] = await Promise.all([
      apiRequest<{ campaigns: ApiFlashCampaign[] }>(
        "/admin/flash-deals/campaigns",
        { method: "GET" }
      ),
      apiRequest<{ products: AdminProduct[] }>("/admin/products", {
        method: "GET",
      }).catch(() => ({ products: [] as AdminProduct[] })),
    ]);
    return {
      campaigns: campRes.campaigns ?? [],
      products: prodRes.products ?? [],
    };
  }, []);

  const loadItems = useCallback(
    async (campaignId: string) => {
      setIsLoadingItems(true);
      try {
        const data = await apiRequest<{ items: ApiFlashDealItem[] }>(
          `/admin/flash-deals/campaigns/${campaignId}/items`,
          { method: "GET" }
        );
        setItems(data.items ?? []);
      } catch (err) {
        notify(
          "error",
          err instanceof ApiError
            ? err.message
            : "Could not load campaign products."
        );
      } finally {
        setIsLoadingItems(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await loadCampaigns();
        if (!active) return;
        setCampaigns(res.campaigns);
        setAllProducts(res.products);
        if (res.campaigns.length > 0) {
          setSelectedCampaignId(res.campaigns[0].id);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : "Could not load flash campaigns."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCampaigns]);

  useEffect(() => {
    if (!selectedCampaignId) {
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ items: ApiFlashDealItem[] }>(
          `/admin/flash-deals/campaigns/${selectedCampaignId}/items`,
          { method: "GET" }
        );
        if (!active) return;
        setItems(res.items ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError
            ? err.message
            : "Could not load campaign products."
        );
      } finally {
        if (active) setIsLoadingItems(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedCampaignId, notify]);

  const refreshAll = async (keepCampaignId?: string | null) => {
    const res = await loadCampaigns();
    setCampaigns(res.campaigns);
    setAllProducts(res.products);
    const targetId = keepCampaignId ?? selectedCampaignId;
    if (targetId && res.campaigns.some((c) => c.id === targetId)) {
      await loadItems(targetId);
    } else if (res.campaigns.length > 0) {
      setSelectedCampaignId(res.campaigns[0].id);
    } else {
      setSelectedCampaignId(null);
      setItems([]);
    }
  };

  // Global KPI stats
  const globalStats = useMemo(() => {
    return {
      total: campaigns.length,
      live: campaigns.filter((c) => c.state === "LIVE").length,
      pending: campaigns.reduce((sum, c) => sum + c.pendingCount, 0),
      approved: campaigns.reduce((sum, c) => sum + c.approvedCount, 0),
    };
  }, [campaigns]);

  const handleCreateCampaign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) {
      notify("error", "Enter a campaign title.");
      return;
    }

    setIsCreating(true);
    try {
      const data = await apiRequest<{ campaign: ApiFlashCampaign }>(
        "/admin/flash-deals/campaigns",
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            startAt: new Date(startAt).toISOString(),
            endAt: new Date(endAt).toISOString(),
            minDiscountPercent: Number.parseInt(minDiscountPercent, 10) || 10,
            minStock: Number.parseInt(minStock, 10) || 1,
            maxSlots: Number.parseInt(maxSlots, 10) || 12,
            isActive: true,
          }),
        }
      );
      setTitle("");
      setIsFormOpen(false);
      setSelectedCampaignId(data.campaign.id);
      await refreshAll(data.campaign.id);
      notify("success", "Flash campaign created.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not create campaign."
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleCampaignActive = async (campaign: ApiFlashCampaign) => {
    setBusyId(campaign.id);
    try {
      await apiRequest(`/admin/flash-deals/campaigns/${campaign.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !campaign.isActive }),
      });
      await refreshAll(campaign.id);
      notify(
        "success",
        campaign.isActive ? "Campaign paused." : "Campaign activated."
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update campaign."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeleteCampaign = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await apiRequest(`/admin/flash-deals/campaigns/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const deletedTitle = deleteTarget.title;
      setDeleteTarget(null);
      await refreshAll(null);
      notify("success", `"${deletedTitle}" deleted.`);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete campaign."
      );
    } finally {
      setBusyId(null);
    }
  };

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedCampaignId) ?? null,
    [campaigns, selectedCampaignId]
  );

  const pickedProduct = allProducts.find((p) => p.id === pickProductId) ?? null;

  const handlePickProduct = (prod: AdminProduct) => {
    setPickProductId(prod.id);
    const base = getBasePrice(prod);
    if (base > 0 && selectedCampaign) {
      const pct = selectedCampaign.minDiscountPercent;
      setPickDiscountPct(String(pct));
      setPickFlashPrice(String(calcFlashPriceFromPercent(base, pct)));
    } else {
      setPickDiscountPct("");
      setPickFlashPrice("");
    }
  };

  const handleAdminPercentChange = (raw: string) => {
    setPickDiscountPct(raw);
    if (!pickedProduct) return;
    const base = getBasePrice(pickedProduct);
    if (raw.trim() === "") {
      setPickFlashPrice("");
      return;
    }
    const pct = Number(raw);
    if (Number.isFinite(pct) && pct > 0 && pct < 100 && base > 0) {
      setPickFlashPrice(String(calcFlashPriceFromPercent(base, pct)));
    }
  };

  const handleAdminPriceChange = (raw: string) => {
    setPickFlashPrice(raw);
    if (!pickedProduct) return;
    const base = getBasePrice(pickedProduct);
    if (raw.trim() === "") {
      setPickDiscountPct("");
      return;
    }
    const price = Number(raw);
    if (Number.isFinite(price) && price > 0 && base > 0) {
      setPickDiscountPct(String(calcDiscountPercent(base, price)));
    }
  };

  const handleAddAdminItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCampaignId) return;
    if (!pickProductId) {
      notify("error", "Select a product.");
      return;
    }
    const priceNum = Number.parseFloat(pickFlashPrice) || 0;
    if (priceNum <= 0) {
      notify("error", "Enter a valid flash price.");
      return;
    }

    setIsAddingItem(true);
    try {
      await apiRequest(
        `/admin/flash-deals/campaigns/${selectedCampaignId}/items`,
        {
          method: "POST",
          body: JSON.stringify({
            productId: pickProductId,
            flashPrice: priceNum,
            sortOrder: Number.parseInt(pickSortOrder, 10) || 0,
          }),
        }
      );
      setPickProductId("");
      setPickDiscountPct("");
      setPickFlashPrice("");
      setPickSortOrder("0");
      setProductSearch("");
      setIsAddItemOpen(false);
      await refreshAll(selectedCampaignId);
      notify("success", "Product added directly to Flash Deals.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not add product."
      );
    } finally {
      setIsAddingItem(false);
    }
  };

  const handleUpdateItemStatus = async (
    item: ApiFlashDealItem,
    status: ItemStatus,
    reason?: string
  ) => {
    setBusyId(item.id);
    try {
      await apiRequest(`/admin/flash-deals/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          rejectionReason: reason?.trim() || undefined,
        }),
      });
      setRejectTarget(null);
      setRejectReason("");
      await refreshAll(item.campaignId);
      notify(
        "success",
        status === "APPROVED"
          ? "Product approved for Flash Deals."
          : "Submission rejected. Seller notified."
      );
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update item."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveItem = async (item: ApiFlashDealItem) => {
    setBusyId(item.id);
    try {
      await apiRequest(`/admin/flash-deals/items/${item.id}`, {
        method: "DELETE",
      });
      await refreshAll(item.campaignId);
      notify("success", "Product removed from campaign.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not remove item."
      );
    } finally {
      setBusyId(null);
    }
  };

  const itemCounts = useMemo(() => {
    return {
      ALL: items.length,
      PENDING: items.filter((i) => i.status === "PENDING").length,
      APPROVED: items.filter((i) => i.status === "APPROVED").length,
      REJECTED: items.filter((i) => i.status === "REJECTED").length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (itemTab === "ALL") return items;
    return items.filter((item) => item.status === itemTab);
  }, [items, itemTab]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const existingIds = new Set(items.map((i) => i.productId));
    return allProducts.filter((p) => {
      if (existingIds.has(p.id)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.seller.name.toLowerCase().includes(q)
      );
    });
  }, [allProducts, items, productSearch]);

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
          onClick={() => setIsFormOpen((v) => !v)}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          {isFormOpen ? (
            <>
              <X className="h-4 w-4" />
              <span>Close</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>New Campaign</span>
            </>
          )}
        </button>
      </div>

      {/* Compact Summary Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Total Campaigns
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {globalStats.total}
          </p>
        </div>
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Live Now
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {globalStats.live}
          </p>
        </div>
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Pending Reviews
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {globalStats.pending}
          </p>
        </div>
        <div className="border border-border bg-surface px-4 py-3.5 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Approved Deals
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {globalStats.approved}
          </p>
        </div>
      </div>

      {/* Create Campaign Form */}
      {isFormOpen && (
        <form
          onSubmit={(e) => void handleCreateCampaign(e)}
          className="flex flex-col gap-5 border border-primary/25 bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-[16px] font-semibold text-primary">
                Create Flash Deals Campaign
              </h2>
              <p className="text-[12px] text-on-surface-muted">
                Set schedule and eligibility rules that sellers must satisfy.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
              <label className="text-[12px] font-semibold text-primary">
                Campaign Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekend Flash Sale"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                Start Time
              </label>
              <input
                type="datetime-local"
                required
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                End Time
              </label>
              <input
                type="datetime-local"
                required
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                Minimum Discount (%)
              </label>
              <div className="flex h-10 items-center border border-border-strong bg-surface focus-within:border-primary">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={minDiscountPercent}
                  onChange={(e) => setMinDiscountPercent(e.target.value)}
                  className="h-full w-full bg-transparent px-3 text-[13px] tabular-nums focus:outline-none"
                />
                <span className="flex h-full items-center border-l border-border bg-surface-subtle px-3 text-[12px] font-semibold text-on-surface-muted">
                  %
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                Minimum Stock Required
              </label>
              <input
                type="number"
                min={1}
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                Max Homepage Slots
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={maxSlots}
                onChange={(e) => setMaxSlots(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>{isCreating ? "Creating..." : "Create Campaign"}</span>
            </button>
          </div>
        </form>
      )}

      {loadError && (
        <div className="border border-error/30 bg-error-container px-4 py-3 text-[13px] font-medium text-error-text">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading flash campaigns...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="flex flex-col items-center gap-2 border border-border bg-surface px-6 py-16 text-center shadow-card">
          <span className="flex h-12 w-12 items-center justify-center bg-accent-container text-on-accent-container">
            <Zap className="h-6 w-6" strokeWidth={1.5} />
          </span>
          <p className="mt-1 text-[16px] font-semibold text-primary">
            No Flash Deals campaigns yet
          </p>
          <p className="max-w-md text-[13px] text-on-surface-muted">
            Create your first campaign so sellers can submit discounted products
            or add featured items directly.
          </p>
          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="mt-2 inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Create Campaign</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[350px_minmax(0,1fr)] xl:items-start">
          {/* Left: Campaigns Sidebar */}
          <aside className="flex flex-col gap-3">
            <h2 className="px-0.5 text-[12px] font-semibold uppercase tracking-[0.6px] text-on-surface-muted">
              All Campaigns ({campaigns.length})
            </h2>

            {campaigns.map((camp) => {
              const isSelected = camp.id === selectedCampaignId;
              const badge = STATE_BADGE[camp.state];
              const fillPct = Math.min(
                100,
                camp.maxSlots > 0
                  ? Math.round((camp.approvedCount / camp.maxSlots) * 100)
                  : 0
              );

              return (
                <article
                  key={camp.id}
                  onClick={() => {
                    setSelectedCampaignId(camp.id);
                    setItemTab("ALL");
                    setIsAddItemOpen(false);
                  }}
                  className={`cursor-pointer border bg-surface p-4 shadow-card transition-colors ${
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
                      {formatDateTime(camp.startAt)} →{" "}
                      {formatDateTime(camp.endAt)}
                    </span>
                  </p>

                  {/* Slot Progress */}
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-on-surface-muted">
                        Homepage slots
                      </span>
                      <span className="font-semibold text-primary">
                        {camp.approvedCount}/{camp.maxSlots}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-subtle">
                      <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                    <span className="border border-border bg-background px-2 py-0.5 text-on-surface-muted">
                      Min {camp.minDiscountPercent}% off
                    </span>
                    <span className="border border-border bg-background px-2 py-0.5 text-on-surface-muted">
                      Stock ≥ {camp.minStock}
                    </span>
                    {camp.pendingCount > 0 && (
                      <span className="ml-auto bg-accent-container px-2 py-0.5 font-semibold text-on-accent-container">
                        {camp.pendingCount} pending
                      </span>
                    )}
                  </div>

                  <div
                    className="mt-3 flex items-center justify-end gap-1.5 border-t border-border pt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={busyId === camp.id}
                      onClick={() => void handleToggleCampaignActive(camp)}
                      className="inline-flex h-7 cursor-pointer items-center gap-1 border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-primary hover:border-primary disabled:opacity-50"
                    >
                      {camp.isActive ? (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" />
                          <span>Activate</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === camp.id}
                      onClick={() => setDeleteTarget(camp)}
                      aria-label={`Delete ${camp.title}`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:bg-error-container hover:text-error-text disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </aside>

          {/* Right: Selected Campaign Workspace */}
          {selectedCampaign && (
            <section className="flex flex-col border border-border bg-surface shadow-card">
              {/* Spotlight Header */}
              <div className="border-b border-border p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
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
                      <CalendarClock className="h-3.5 w-3.5" />
                      <span>
                        {formatDateTime(selectedCampaign.startAt)} to{" "}
                        {formatDateTime(selectedCampaign.endAt)}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAddItemOpen((v) => !v)}
                    className={`inline-flex h-10 cursor-pointer items-center gap-1.5 px-4 text-[12px] font-semibold transition-colors ${
                      isAddItemOpen
                        ? "border border-border-strong bg-surface text-primary hover:border-primary"
                        : "bg-primary text-on-primary hover:bg-primary-hover"
                    }`}
                  >
                    {isAddItemOpen ? (
                      <>
                        <X className="h-4 w-4" />
                        <span>Close Picker</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" />
                        <span>Add Product Directly</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Campaign Rule Cards */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="border border-border bg-surface p-3.5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                      <Percent className="h-3.5 w-3.5 text-accent" />
                      <span>Min Discount</span>
                    </div>
                    <p className="mt-1.5 text-[20px] font-semibold text-primary tabular-nums">
                      {selectedCampaign.minDiscountPercent}% OFF
                    </p>
                  </div>
                  <div className="border border-border bg-surface p-3.5">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                      <Package className="h-3.5 w-3.5 text-accent" />
                      <span>Min Stock</span>
                    </div>
                    <p className="mt-1.5 text-[20px] font-semibold text-primary tabular-nums">
                      {selectedCampaign.minStock} pcs
                    </p>
                  </div>
                  <div className="border border-border bg-surface p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.5px] text-on-surface-muted">
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="h-3.5 w-3.5 text-accent" />
                        <span>Approved Slots</span>
                      </span>
                      <span className="text-primary tabular-nums">
                        {Math.max(
                          0,
                          selectedCampaign.maxSlots -
                            selectedCampaign.approvedCount
                        )}{" "}
                        left
                      </span>
                    </div>
                    <p className="mt-1.5 text-[20px] font-semibold text-primary tabular-nums">
                      {selectedCampaign.approvedCount} /{" "}
                      {selectedCampaign.maxSlots}
                    </p>
                  </div>
                </div>
              </div>

              {/* Direct Add Product Form (with 2-way calculator) */}
              {isAddItemOpen && (
                <form
                  onSubmit={(e) => void handleAddAdminItem(e)}
                  className="flex flex-col gap-4 border-b border-border bg-surface-subtle/35 p-5 sm:p-6"
                >
                  <div>
                    <h3 className="text-[14px] font-semibold text-primary">
                      Add a Product Directly (Auto-Approved)
                    </h3>
                    <p className="text-[12px] text-on-surface-muted">
                      Search by product title or seller store and set the
                      discount % or flash price.
                    </p>
                  </div>

                  <div className="flex h-10 items-center border border-border-strong bg-surface px-3 focus-within:border-primary">
                    <Search className="h-4 w-4 text-on-surface-muted" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search product or seller..."
                      className="h-full flex-1 bg-transparent px-2.5 text-[13px] focus:outline-none"
                    />
                  </div>

                  <div className="grid max-h-[210px] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
                    {filteredProducts.map((prod) => {
                      const isPicked = pickProductId === prod.id;
                      const regPrice = getBasePrice(prod);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => handlePickProduct(prod)}
                          className={`flex cursor-pointer items-center gap-3 border p-2.5 text-left transition-colors ${
                            isPicked
                              ? "border-primary bg-primary-container/40"
                              : "border-border bg-surface hover:border-border-strong"
                          }`}
                        >
                          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle">
                            {prod.images[0]?.url ? (
                              <Image
                                src={prod.images[0].url}
                                alt={prod.title}
                                fill
                                unoptimized
                                sizes="44px"
                                className="object-cover"
                              />
                            ) : (
                              <Package className="h-4 w-4 text-on-surface-muted" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold text-primary">
                              {prod.title}
                            </p>
                            <p className="truncate text-[11px] text-on-surface-muted tabular-nums">
                              {prod.seller.name} &middot; {formatTaka(regPrice)}
                            </p>
                          </div>
                          {isPicked && (
                            <Check className="h-4 w-4 shrink-0 text-primary" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {pickedProduct && (
                    <div className="border border-border bg-surface p-4">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-medium text-on-surface-muted">
                          Quick discount:
                        </span>
                        {[
                          selectedCampaign.minDiscountPercent,
                          20,
                          30,
                          40,
                          50,
                        ]
                          .filter(
                            (v, idx, arr) =>
                              v >= 1 && v <= 85 && arr.indexOf(v) === idx
                          )
                          .sort((a, b) => a - b)
                          .slice(0, 5)
                          .map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => handleAdminPercentChange(String(pct))}
                              className="cursor-pointer border border-border-strong bg-background px-2.5 py-1 text-[11px] font-semibold text-primary hover:border-primary tabular-nums"
                            >
                              {pct}% OFF
                            </button>
                          ))}
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr_110px_auto] md:items-end">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-primary">
                            Discount (%)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={pickDiscountPct}
                            onChange={(e) =>
                              handleAdminPercentChange(e.target.value)
                            }
                            className="h-10 w-full border border-border-strong bg-surface px-3 text-[13px] font-semibold tabular-nums focus:border-primary focus:outline-none"
                          />
                        </div>

                        <div className="hidden h-10 items-center justify-center text-on-surface-muted md:flex">
                          <ArrowLeftRight className="h-4 w-4" />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-primary">
                            Flash Price (৳) — Reg:{" "}
                            {formatTaka(getBasePrice(pickedProduct))}
                          </label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={pickFlashPrice}
                            onChange={(e) =>
                              handleAdminPriceChange(e.target.value)
                            }
                            className="h-10 w-full border border-border-strong bg-surface px-3 text-[13px] font-semibold tabular-nums focus:border-primary focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-primary">
                            Sort Order
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={pickSortOrder}
                            onChange={(e) => setPickSortOrder(e.target.value)}
                            className="h-10 w-full border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={isAddingItem}
                          className="h-10 cursor-pointer bg-primary px-4 text-[12px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60"
                        >
                          {isAddingItem ? "Adding..." : "Add Deal"}
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}

              {/* Submissions Section */}
              <div className="p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-[14px] font-semibold text-primary">
                    Campaign Products &amp; Seller Submissions
                  </h3>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map(
                      (tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setItemTab(tab)}
                          className={`cursor-pointer border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                            itemTab === tab
                              ? "border-primary bg-primary text-on-primary"
                              : "border-border bg-background text-on-surface-muted hover:border-primary"
                          }`}
                        >
                          {tab === "ALL" ? "All" : ITEM_BADGE[tab].label} (
                          {itemCounts[tab]})
                        </button>
                      )
                    )}
                  </div>
                </div>

                {isLoadingItems ? (
                  <div className="flex items-center justify-center py-12 text-[13px] text-on-surface-muted">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading products...
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 border border-dashed border-border bg-background/60 px-6 py-12 text-center">
                    <Package
                      className="h-7 w-7 text-on-surface-muted"
                      strokeWidth={1.5}
                    />
                    <p className="text-[13px] font-medium text-primary">
                      No products in this tab yet.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border border border-border">
                    {filteredItems.map((item) => {
                      const badge = ITEM_BADGE[item.status];
                      const isBusy = busyId === item.id;
                      return (
                        <article
                          key={item.id}
                          className="flex flex-col gap-3 bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle text-on-surface-muted">
                              {item.imageUrl ? (
                                <Image
                                  src={item.imageUrl}
                                  alt={item.productTitle}
                                  fill
                                  unoptimized
                                  sizes="56px"
                                  className="object-cover"
                                />
                              ) : (
                                <Package className="h-5 w-5" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate text-[14px] font-semibold text-primary">
                                  {item.productTitle}
                                </p>
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.4px] ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                                {item.submittedByAdmin && (
                                  <span className="border border-primary/20 bg-primary-container px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                    Admin Added
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-on-surface-muted tabular-nums">
                                <span className="font-medium text-primary">
                                  {item.storeName}
                                </span>
                                <span>&middot;</span>
                                <span className="text-[14px] font-semibold text-primary">
                                  {formatTaka(item.flashPrice)}
                                </span>
                                <span className="line-through">
                                  {formatTaka(item.originalPrice)}
                                </span>
                                <span className="bg-error-container px-1.5 py-0.5 text-[11px] font-semibold text-error-text">
                                  -{item.discountPercent}%
                                </span>
                                <span className="border border-border bg-background px-1.5 py-0.5 text-[11px]">
                                  Stock: {item.totalStock}
                                </span>
                              </div>

                              {item.rejectionReason && (
                                <p className="mt-2 border border-error/20 bg-error-container px-2.5 py-1.5 text-[12px] text-error-text">
                                  <strong>Rejection reason:</strong>{" "}
                                  {item.rejectionReason}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.status !== "APPROVED" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleUpdateItemStatus(item, "APPROVED")
                                }
                                className="inline-flex h-8 cursor-pointer items-center gap-1 bg-success px-3 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Approve</span>
                              </button>
                            )}
                            {item.status === "PENDING" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectTarget(item);
                                  setRejectReason("");
                                }}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 bg-error px-3 text-[12px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRemoveItem(item)}
                              aria-label="Remove product"
                              className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border-strong bg-surface text-on-surface-muted hover:border-error/40 hover:bg-error-container hover:text-error-text disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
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

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setRejectTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-[460px] flex-col gap-4 border border-border bg-surface p-6 shadow-card-hover"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[17px] font-semibold text-error-text">
                  Reject Flash Deal Submission
                </h3>
                <p className="mt-0.5 text-[12px] text-on-surface-muted">
                  The seller will receive an email notification automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="cursor-pointer text-on-surface-muted hover:text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border border-border bg-background px-3 py-2 text-[13px]">
              <span className="text-on-surface-muted">Product: </span>
              <span className="font-semibold text-primary">
                {rejectTarget.productTitle}
              </span>
            </div>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Optional reason (e.g. Discount is too low compared to market price)"
              className="border border-border-strong bg-surface p-3 text-[13px] focus:border-error focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() =>
                  void handleUpdateItemStatus(
                    rejectTarget,
                    "REJECTED",
                    rejectReason
                  )
                }
                className="h-9 cursor-pointer bg-error px-4 text-[12px] font-semibold text-on-primary disabled:opacity-60"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Campaign Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-[440px] flex-col gap-4 border border-border bg-surface p-6 shadow-card-hover"
          >
            <h3 className="text-[17px] font-semibold text-error-text">
              Delete Campaign?
            </h3>
            <p className="text-[13px] text-on-surface-muted">
              Are you sure you want to permanently delete{" "}
              <strong className="text-primary">{deleteTarget.title}</strong> and
              all {deleteTarget.totalItems} product submissions inside it?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[12px] font-medium text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void handleConfirmDeleteCampaign()}
                className="h-9 cursor-pointer bg-error px-4 text-[12px] font-semibold text-on-primary disabled:opacity-60"
              >
                {busyId === deleteTarget.id ? "Deleting..." : "Delete Campaign"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border px-4 py-3 text-[13px] font-medium shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-primary bg-primary text-on-primary"
              : "border-error/25 bg-error-container text-error-text"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {toast.tone === "success" ? (
              <Check className="h-4 w-4 shrink-0 text-accent" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
