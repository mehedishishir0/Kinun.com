"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Pause,
  Play,
  Trash2,
  X,
} from "lucide-react";
import { useSellerAuth } from "@/components/auth/SellerAuthContext";
import { ApiError, apiRequest } from "@/lib/api";
import type { SellerStore } from "@/types/seller";

export function SettingsClient() {
  const router = useRouter();
  const { setUser } = useSellerAuth();

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Store Status
  const [store, setStore] = useState<SellerStore | null>(null);
  const [isLoadingStore, setIsLoadingStore] = useState(true);
  const [storeLoadError, setStoreLoadError] = useState<string | null>(null);
  const [isTogglingPause, setIsTogglingPause] = useState(false);

  // Delete Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const fetchStoreStatus = useCallback(async () => {
    try {
      const data = await apiRequest<{ store: SellerStore | null }>(
        "/seller/store",
        { method: "GET" }
      );
      return { store: data.store, error: null as string | null };
    } catch (error) {
      return {
        store: null as SellerStore | null,
        error:
          error instanceof ApiError
            ? error.message
            : "Could not load store status.",
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await fetchStoreStatus();
      if (!active) return;
      setStore(result.store);
      setStoreLoadError(result.error);
      setIsLoadingStore(false);
    })();
    return () => {
      active = false;
    };
  }, [fetchStoreStatus]);

  const handleRetryStore = async () => {
    setIsLoadingStore(true);
    setStoreLoadError(null);
    const result = await fetchStoreStatus();
    setStore(result.store);
    setStoreLoadError(result.error);
    setIsLoadingStore(false);
  };

  const handleUpdatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentPassword) {
      notify("error", "Enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      notify("error", "New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify("error", "Passwords do not match.");
      return;
    }
    if (currentPassword === newPassword) {
      notify("error", "New password must be different from current password.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const data = await apiRequest<{ message: string }>(
        "/auth/change-password",
        {
          method: "PATCH",
          body: JSON.stringify({ currentPassword, newPassword }),
        }
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify("success", data.message || "Password updated.");
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not update password."
      );
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleTogglePause = async () => {
    if (!store) return;
    const nextPaused = !store.isPaused;
    setIsTogglingPause(true);
    try {
      const data = await apiRequest<{ store: SellerStore }>(
        "/seller/store/pause",
        {
          method: "PATCH",
          body: JSON.stringify({ isPaused: nextPaused }),
        }
      );
      setStore(data.store);
      notify(
        "success",
        data.store.isPaused
          ? "Store paused. Hidden from customers."
          : "Store resumed and live."
      );
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not update store status."
      );
    } finally {
      setIsTogglingPause(false);
    }
  };

  const handleDeleteStore = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (confirmText.trim().toUpperCase() !== "DELETE") return;

    setIsDeleting(true);
    try {
      await apiRequest<{ message: string }>("/seller/store", {
        method: "DELETE",
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      setDeleteModalOpen(false);
      setUser(null);
      router.replace("/login");
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not delete store. Please try again."
      );
      setIsDeleting(false);
    }
  };

  const isStorePaused = Boolean(store?.isPaused);
  const isBlockedByAdmin =
    store?.status === "SUSPENDED" || store?.status === "REJECTED";

  const statusBadge = (() => {
    if (!store) {
      return {
        label: "Not Created",
        className: "bg-surface-subtle text-on-surface-muted",
      };
    }
    if (store.status === "SUSPENDED") {
      return {
        label: "Suspended",
        className: "bg-error-container text-error-text",
      };
    }
    if (store.status === "REJECTED") {
      return {
        label: "Rejected",
        className: "bg-error-container text-error-text",
      };
    }
    if (store.isPaused) {
      return {
        label: "Paused",
        className: "bg-accent-container text-on-accent-container",
      };
    }
    if (store.status === "PENDING") {
      return {
        label: "Pending",
        className: "bg-accent-container text-on-accent-container",
      };
    }
    return {
      label: "Live",
      className: "bg-success-container text-success-text",
    };
  })();

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Settings
      </h1>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:items-start">
        {/* Change Password */}
        <form
          onSubmit={(e) => void handleUpdatePassword(e)}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h2 className="text-[16px] font-semibold text-primary">
              Change Password
            </h2>
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
              className="cursor-pointer text-on-surface-muted hover:text-primary"
            >
              {showPasswords ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="seller-current-pw"
              className="text-[13px] font-medium text-primary"
            >
              Current Password
            </label>
            <input
              id="seller-current-pw"
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="seller-new-pw"
              className="text-[13px] font-medium text-primary"
            >
              New Password
            </label>
            <input
              id="seller-new-pw"
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="seller-confirm-pw"
              className="text-[13px] font-medium text-primary"
            >
              Confirm Password
            </label>
            <input
              id="seller-confirm-pw"
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={isUpdatingPassword}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isUpdatingPassword && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {isUpdatingPassword ? "Updating..." : "Update Password"}
              </span>
            </button>
          </div>
        </form>

        {/* Store Controls */}
        <div className="flex flex-col gap-5">
          {/* Pause / Resume Store */}
          <section className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
              <h2 className="text-[16px] font-semibold text-primary">
                Store Status
              </h2>
              {!isLoadingStore && !storeLoadError && (
                <span
                  className={`px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${statusBadge.className}`}
                >
                  {statusBadge.label}
                </span>
              )}
            </div>

            {isLoadingStore ? (
              <div className="flex flex-col gap-3">
                <div className="h-4 w-full animate-pulse bg-surface-subtle" />
                <div className="h-10 w-32 animate-pulse bg-surface-subtle" />
              </div>
            ) : storeLoadError ? (
              <div className="flex flex-col items-start gap-3 text-[13px] text-error-text">
                <p>{storeLoadError}</p>
                <button
                  type="button"
                  onClick={() => void handleRetryStore()}
                  className="inline-flex h-9 cursor-pointer items-center border border-border-strong bg-surface px-4 text-[12px] font-semibold text-primary hover:border-primary"
                >
                  Retry
                </button>
              </div>
            ) : !store ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-[13px] leading-5 text-on-surface-muted">
                  Create your store profile first before managing store
                  availability.
                </p>
                <Link
                  href="/profile"
                  className="inline-flex h-10 items-center border border-border-strong bg-surface px-4 text-[13px] font-semibold text-primary hover:border-primary"
                >
                  Set Up Store Profile
                </Link>
              </div>
            ) : isBlockedByAdmin ? (
              <p className="text-[13px] leading-5 text-error-text">
                {store.status === "SUSPENDED"
                  ? "Your store is currently suspended by an administrator and cannot be paused or resumed."
                  : "Your store application was rejected. Please contact support for assistance."}
              </p>
            ) : (
              <>
                <p className="text-[13px] leading-5 text-on-surface-muted">
                  {isStorePaused
                    ? "Your store is currently hidden from customers. Resume anytime to accept orders again."
                    : "Temporarily pause your store to stop new orders while keeping your products saved."}
                </p>

                <div>
                  <button
                    type="button"
                    disabled={isTogglingPause}
                    onClick={() => void handleTogglePause()}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 border px-4 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                      isStorePaused
                        ? "border-primary bg-primary text-on-primary hover:bg-primary-hover"
                        : "border-border-strong bg-surface text-primary hover:border-primary"
                    }`}
                  >
                    {isTogglingPause ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : isStorePaused ? (
                      <Play className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Pause className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {isTogglingPause
                        ? "Updating..."
                        : isStorePaused
                          ? "Resume Store"
                          : "Pause Store"}
                    </span>
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Delete Store */}
          <section className="flex flex-col gap-4 border border-error/30 bg-surface p-5 shadow-card sm:p-6">
            <div className="flex items-center gap-2 border-b border-border pb-4">
              <AlertTriangle
                className="h-4 w-4 text-error"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h2 className="text-[16px] font-semibold text-error-text">
                Delete Store
              </h2>
            </div>

            <p className="text-[13px] leading-5 text-on-surface-muted">
              Permanently remove your store, listings, and seller account. This
              action cannot be undone.
            </p>

            <div>
              <button
                type="button"
                onClick={() => {
                  setConfirmText("");
                  setDeleteModalOpen(true);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-2 border border-error bg-error px-4 text-[13px] font-semibold text-on-primary transition-opacity hover:opacity-90"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Store</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm store deletion"
        >
          <form
            onSubmit={(e) => void handleDeleteStore(e)}
            className="flex w-full max-w-[440px] flex-col gap-4 border border-border bg-surface p-6 shadow-card-hover"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-semibold text-error-text">
                Confirm Delete Store
              </h2>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteModalOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-[13px] leading-5 text-on-surface-muted">
              Type <span className="font-semibold text-primary">DELETE</span>{" "}
              below to permanently delete your store and seller account.
            </p>

            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              disabled={isDeleting}
              placeholder="DELETE"
              className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-error focus:outline-none disabled:opacity-60"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteModalOpen(false)}
                className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  confirmText.trim().toUpperCase() !== "DELETE" || isDeleting
                }
                className="inline-flex h-10 cursor-pointer items-center gap-2 bg-error px-4 text-[13px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isDeleting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{isDeleting ? "Deleting..." : "Permanently Delete"}</span>
              </button>
            </div>
          </form>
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
            {toast.tone === "success" ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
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
