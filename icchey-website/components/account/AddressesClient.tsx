"use client";

import { useState, type FormEvent } from "react";
import { Check, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { INITIAL_ADDRESSES, type SavedAddress } from "@/data/account";

const EMPTY_FORM: Omit<SavedAddress, "id" | "isDefault"> = {
  label: "Home",
  recipient: "",
  phone: "",
  street: "",
  area: "",
  city: "Dhaka",
};

export function AddressesClient() {
  const [addresses, setAddresses] = useState<SavedAddress[]>(INITIAL_ADDRESSES);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setIsFormOpen(true);
  };

  const openEdit = (addr: SavedAddress) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipient: addr.recipient,
      phone: addr.phone,
      street: addr.street,
      area: addr.area,
      city: addr.city,
    });
    setIsFormOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.recipient.trim() || !form.street.trim() || !form.phone.trim()) {
      return;
    }

    if (editingId) {
      setAddresses((prev) =>
        prev.map((addr) =>
          addr.id === editingId ? { ...addr, ...form } : addr
        )
      );
    } else {
      setAddresses((prev) => [
        ...prev,
        {
          id: `addr-${Date.now()}`,
          ...form,
          isDefault: prev.length === 0,
        },
      ]);
    }
    setIsFormOpen(false);
    setEditingId(null);
  };

  const setDefault = (id: string) => {
    setAddresses((prev) =>
      prev.map((addr) => ({ ...addr, isDefault: addr.id === id }))
    );
  };

  const removeAddress = (id: string) => {
    setAddresses((prev) => {
      const next = prev.filter((addr) => addr.id !== id);
      if (next.length > 0 && !next.some((a) => a.isDefault)) {
        next[0] = { ...next[0], isDefault: true };
      }
      return next;
    });
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
          Addresses
        </h1>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Address</span>
        </button>
      </div>

      {/* Add / Edit Inline Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-primary">
              {editingId ? "Edit Address" : "New Address"}
            </h2>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              aria-label="Close form"
              className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">Label</label>
              <select
                value={form.label}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    label: e.target.value as SavedAddress["label"],
                  }))
                }
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="Home">Home</option>
                <option value="Office">Office</option>
                <option value="Other">Other</option>
              </select>
            </div>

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
                placeholder="Arif Rahman"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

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
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
              <label className="text-[12px] font-semibold text-primary">Street</label>
              <input
                type="text"
                required
                value={form.street}
                onChange={(e) =>
                  setForm((f) => ({ ...f, street: e.target.value }))
                }
                placeholder="House, Road"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">Area</label>
              <input
                type="text"
                value={form.area}
                onChange={(e) =>
                  setForm((f) => ({ ...f, area: e.target.value }))
                }
                placeholder="Dhanmondi"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-primary">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) =>
                  setForm((f) => ({ ...f, city: e.target.value }))
                }
                placeholder="Dhaka"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Save Address</span>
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
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {addresses.map((addr) => (
          <article
            key={addr.id}
            className="flex flex-col justify-between gap-4 border border-border bg-surface p-5 shadow-card"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">
                  <MapPin className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <span>{addr.label}</span>
                </span>
                {addr.isDefault && (
                  <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold leading-[14px] text-on-accent-container">
                    Default
                  </span>
                )}
              </div>

              <p className="text-[14px] font-semibold text-primary">
                {addr.recipient}
              </p>
              <p className="text-[13px] leading-5 text-on-surface-muted">
                {addr.street}
                {addr.area ? `, ${addr.area}` : ""}
                {addr.city ? `, ${addr.city}` : ""}
              </p>
              <p className="text-[13px] text-on-surface-muted tabular-nums">
                {addr.phone}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              {!addr.isDefault ? (
                <button
                  type="button"
                  onClick={() => setDefault(addr.id)}
                  className="cursor-pointer text-[12px] font-semibold text-primary underline underline-offset-4 hover:text-accent"
                >
                  Set Default
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(addr)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-2.5 text-[12px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeAddress(addr.id)}
                  aria-label="Delete address"
                  className="inline-flex h-8 cursor-pointer items-center justify-center border border-border px-2 text-on-surface-muted hover:border-error/40 hover:text-error"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
