"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Check,
  ChevronDown,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { ApiError, apiRequest } from "@/lib/api";
import {
  DISTRICT_NAMES,
  getDeliveryFeeForDistrict,
  getUpazilasByDistrict,
} from "@/data/bd-locations";

export interface CustomerAddressItem {
  id: string;
  label: "Home" | "Office" | "Other";
  recipient: string;
  phone: string;
  district: string;
  upazila: string;
  street: string;
  isDefault: boolean;
  deliveryZone: "dhaka" | "outside";
  deliveryFee: number;
  deliveryEta: string;
}

interface AddressFormState {
  label: "Home" | "Office" | "Other";
  recipient: string;
  phone: string;
  district: string;
  upazila: string;
  street: string;
  isDefault: boolean;
}

const EMPTY_FORM: AddressFormState = {
  label: "Home",
  recipient: "",
  phone: "",
  district: "Dhaka",
  upazila: "",
  street: "",
  isDefault: false,
};

export function AddressesClient() {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<CustomerAddressItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormState>(EMPTY_FORM);
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ addresses: CustomerAddressItem[] }>(
          "/account/addresses",
          { method: "GET" }
        );
        if (!active) return;
        setAddresses(res.addresses ?? []);
      } catch (err) {
        if (!active) return;
        notify(
          "error",
          err instanceof ApiError ? err.message : "Could not load addresses."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const upazilas = useMemo(
    () => getUpazilasByDistrict(form.district),
    [form.district]
  );

  const deliveryPreview = useMemo(
    () => getDeliveryFeeForDistrict(form.district),
    [form.district]
  );

  const openAdd = () => {
    const fullName = user
      ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
      : "";
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      recipient: fullName,
      phone: user?.phone ?? "",
      isDefault: addresses.length === 0,
    });
    setIsFormOpen(true);
  };

  const openEdit = (addr: CustomerAddressItem) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipient: addr.recipient,
      phone: addr.phone,
      district: addr.district,
      upazila: addr.upazila,
      street: addr.street,
      isDefault: addr.isDefault,
    });
    setIsFormOpen(true);
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setForm((f) => ({
      ...f,
      district: nextDistrict,
      upazila: "",
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      !form.recipient.trim() ||
      !form.phone.trim() ||
      !form.district.trim() ||
      !form.upazila.trim() ||
      !form.street.trim()
    ) {
      notify("error", "Please fill in district, upazila, and street address.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        label: form.label,
        recipient: form.recipient.trim(),
        phone: form.phone.trim(),
        district: form.district.trim(),
        upazila: form.upazila.trim(),
        street: form.street.trim(),
        isDefault: form.isDefault,
      };

      if (editingId) {
        await apiRequest<{ address: CustomerAddressItem }>(
          `/account/addresses/${editingId}`,
          { method: "PATCH", body: JSON.stringify(payload) }
        );
        notify("success", "Address updated.");
      } else {
        await apiRequest<{ address: CustomerAddressItem }>(
          "/account/addresses",
          { method: "POST", body: JSON.stringify(payload) }
        );
        notify("success", "Address added.");
      }

      const listRes = await apiRequest<{ addresses: CustomerAddressItem[] }>(
        "/account/addresses",
        { method: "GET" }
      );
      setAddresses(listRes.addresses ?? []);
      setIsFormOpen(false);
      setEditingId(null);
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not save address."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    setBusyId(id);
    try {
      await apiRequest(`/account/addresses/${id}/default`, {
        method: "PATCH",
      });
      setAddresses((prev) =>
        prev.map((addr) => ({ ...addr, isDefault: addr.id === id }))
      );
      notify("success", "Default delivery address updated.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update default."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await apiRequest(`/account/addresses/${id}`, { method: "DELETE" });
      const listRes = await apiRequest<{ addresses: CustomerAddressItem[] }>(
        "/account/addresses",
        { method: "GET" }
      );
      setAddresses(listRes.addresses ?? []);
      notify("success", "Address deleted.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not delete address."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Addresses
          </h1>
          <p className="text-[13px] text-on-surface-muted">
            Add multiple delivery addresses. Delivery fee updates automatically
            based on your selected district.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Address</span>
        </button>
      </div>

      {/* Add / Edit Form */}
      {isFormOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-4 border border-border border-t-2 border-t-primary bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-[15px] font-semibold text-primary">
              {editingId ? "Edit Address" : "New Delivery Address"}
            </h2>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 bg-primary-container px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {deliveryPreview.zone === "dhaka"
                    ? "Inside Dhaka"
                    : "Outside Dhaka"}{" "}
                  · ৳{deliveryPreview.fee} ({deliveryPreview.eta})
                </span>
              </span>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close form"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Label */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                Address Label
              </label>
              <div className="relative">
                <select
                  value={form.label}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      label: e.target.value as AddressFormState["label"],
                    }))
                  }
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="Home">Home</option>
                  <option value="Office">Office</option>
                  <option value="Other">Other</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Recipient */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                Recipient Name
              </label>
              <input
                type="text"
                required
                value={form.recipient}
                onChange={(e) =>
                  setForm((f) => ({ ...f, recipient: e.target.value }))
                }
                placeholder="Full name"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            {/* Phone */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">
                Mobile Number
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value }))
                }
                placeholder="01XXXXXXXXX"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            {/* District (জেলা) */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="address-district"
                className="text-[12px] font-semibold text-primary"
              >
                District (জেলা)
              </label>
              <div className="relative">
                <select
                  id="address-district"
                  required
                  value={form.district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  {DISTRICT_NAMES.map((districtName) => (
                    <option key={districtName} value={districtName}>
                      {districtName}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Upazila / Thana (উপজেলা/থানা) */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="address-upazila"
                className="text-[12px] font-semibold text-primary"
              >
                Upazila / Thana (উপজেলা / থানা)
              </label>
              <div className="relative">
                <select
                  id="address-upazila"
                  required
                  value={form.upazila}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, upazila: e.target.value }))
                  }
                  className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="">Select upazila / thana</option>
                  {upazilas.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Detailed Street / Local Address */}
            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="address-street"
                className="text-[12px] font-semibold text-primary"
              >
                Detailed Address (বাসা / রোড / এলাকা / ল্যান্ডমার্ক)
              </label>
              <input
                id="address-street"
                type="text"
                required
                value={form.street}
                onChange={(e) =>
                  setForm((f) => ({ ...f, street: e.target.value }))
                }
                placeholder="e.g. House 14, Road 6, Block C, near Central Mosque"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-[13px] text-on-surface">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) =>
                setForm((f) => ({ ...f, isDefault: e.target.checked }))
              }
              className="h-4 w-4 accent-primary"
            />
            <span>Set as default delivery address</span>
          </label>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{editingId ? "Update Address" : "Save Address"}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="inline-flex h-10 cursor-pointer items-center border border-border px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Address Cards Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 border border-border bg-surface py-16 text-[13px] text-on-surface-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading saved addresses...</span>
        </div>
      ) : addresses.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-3 border border-border bg-surface px-6 py-14 text-center shadow-card">
          <span className="flex h-12 w-12 items-center justify-center bg-surface-subtle text-on-surface-muted">
            <MapPin className="h-6 w-6" strokeWidth={1.5} />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="text-[16px] font-semibold text-primary">
              No saved addresses yet
            </h2>
            <p className="text-[13px] text-on-surface-muted">
              Add your district, upazila, and detailed address for faster
              checkout and automatic delivery fee calculation.
            </p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="mt-1 inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Add First Address</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <article
              key={addr.id}
              className={`flex flex-col justify-between gap-4 border bg-surface p-5 shadow-card ${
                addr.isDefault ? "border-primary" : "border-border"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">
                    <MapPin
                      className="h-4 w-4 text-accent"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{addr.label}</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-on-surface-muted tabular-nums">
                      {addr.deliveryZone === "dhaka"
                        ? "Inside Dhaka"
                        : "Outside Dhaka"}{" "}
                      · ৳{addr.deliveryFee}
                    </span>
                    {addr.isDefault && (
                      <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-on-accent-container">
                        Default
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-[14px] font-semibold text-primary">
                  {addr.recipient}
                </p>
                <p className="text-[13px] leading-5 text-on-surface-muted">
                  {addr.street}
                  <br />
                  {addr.upazila}, {addr.district}
                </p>
                <p className="text-[13px] text-on-surface-muted tabular-nums">
                  {addr.phone}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                {!addr.isDefault ? (
                  <button
                    type="button"
                    disabled={busyId === addr.id}
                    onClick={() => void handleSetDefault(addr.id)}
                    className="cursor-pointer text-[12px] font-semibold text-primary underline underline-offset-4 hover:text-accent disabled:opacity-50"
                  >
                    Set Default
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === addr.id}
                    onClick={() => openEdit(addr)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-2.5 text-[12px] font-medium text-on-surface-muted hover:border-primary hover:text-primary disabled:opacity-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === addr.id}
                    onClick={() => void handleDelete(addr.id)}
                    aria-label="Delete address"
                    className="inline-flex h-8 cursor-pointer items-center justify-center border border-border px-2 text-on-surface-muted hover:border-error/40 hover:text-error disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border px-4 py-3 text-[13px] font-medium shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-success/20 bg-success-container text-success-text"
              : "border-error/20 bg-error-container text-error-text"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
