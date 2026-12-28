"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Pause,
  Play,
  Trash2,
  X,
} from "lucide-react";

export function SettingsClient() {
  const router = useRouter();

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  // Store Status
  const [isStorePaused, setIsStorePaused] = useState(false);

  // Delete Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  // Toast
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 2800);
  };

  const handleUpdatePassword = (event: FormEvent<HTMLFormElement>) => {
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
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    notify("success", "Password updated.");
  };

  const handleTogglePause = () => {
    setIsStorePaused((prev) => {
      const next = !prev;
      notify(
        "success",
        next ? "Store paused. Hidden from customers." : "Store resumed and live."
      );
      return next;
    });
  };

  const handleDeleteStore = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (confirmText.trim().toUpperCase() !== "DELETE") return;
    setDeleteModalOpen(false);
    router.push("/login");
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Settings
      </h1>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:items-start">
        {/* Change Password */}
        <form
          onSubmit={handleUpdatePassword}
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
              className="inline-flex h-10 cursor-pointer items-center justify-center bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Update Password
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
              <span
                className={`px-2.5 py-0.5 text-[11px] font-semibold leading-[14px] ${
                  isStorePaused
                    ? "bg-accent-container text-on-accent-container"
                    : "bg-success-container text-success-text"
                }`}
              >
                {isStorePaused ? "Paused" : "Live"}
              </span>
            </div>

            <p className="text-[13px] leading-5 text-on-surface-muted">
              {isStorePaused
                ? "Your store is currently hidden from customers. Resume anytime to accept orders again."
                : "Temporarily pause your store to stop new orders while keeping your products saved."}
            </p>

            <div>
              <button
                type="button"
                onClick={handleTogglePause}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 border px-4 text-[13px] font-semibold transition-colors ${
                  isStorePaused
                    ? "border-primary bg-primary text-on-primary hover:bg-primary-hover"
                    : "border-border-strong bg-surface text-primary hover:border-primary"
                }`}
              >
                {isStorePaused ? (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Resume Store</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    <span>Pause Store</span>
                  </>
                )}
              </button>
            </div>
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
            onSubmit={handleDeleteStore}
            className="flex w-full max-w-[440px] flex-col gap-4 border border-border bg-surface p-6 shadow-card-hover"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-semibold text-error-text">
                Confirm Delete Store
              </h2>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-[13px] leading-5 text-on-surface-muted">
              Type <span className="font-semibold text-primary">DELETE</span>{" "}
              below to permanently delete your store.
            </p>

            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-error focus:outline-none"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={confirmText.trim().toUpperCase() !== "DELETE"}
                className="h-10 cursor-pointer bg-error px-4 text-[13px] font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Permanently Delete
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
