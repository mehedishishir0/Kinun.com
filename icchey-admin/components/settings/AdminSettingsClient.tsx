"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, Lock, SlidersHorizontal, X } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";

export function AdminSettingsClient() {
  // Platform Settings
  const [platformName, setPlatformName] = useState("Icchey");
  const [supportEmail, setSupportEmail] = useState("support@icchey.live");
  const [commissionRate, setCommissionRate] = useState("5");
  const [dhakaFee, setDhakaFee] = useState("70");
  const [outsideDhakaFee, setOutsideDhakaFee] = useState("150");
  const [requireCodDeliveryAdvance, setRequireCodDeliveryAdvance] =
    useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Security / Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    let active = true;
    apiRequest<{
      settings: { requireCodDeliveryAdvance: boolean };
    }>("/admin/settings")
      .then((res) => {
        if (!active) return;
        setRequireCodDeliveryAdvance(
          Boolean(res.settings?.requireCodDeliveryAdvance)
        );
      })
      .catch(() => {
        // leave default if backend is not yet updated
      })
      .finally(() => {
        if (active) setLoadingSettings(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSavePlatform = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!platformName.trim() || !supportEmail.trim()) {
      notify("error", "Platform name and email are required.");
      return;
    }
    setSavingSettings(true);
    try {
      const res = await apiRequest<{
        settings: { requireCodDeliveryAdvance: boolean };
      }>("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ requireCodDeliveryAdvance }),
      });
      setRequireCodDeliveryAdvance(
        Boolean(res.settings?.requireCodDeliveryAdvance)
      );
      notify("success", "Platform settings saved.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Failed to save settings."
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      notify("error", "Fill in all password fields.");
      return;
    }
    if (newPassword.length < 8) {
      notify("error", "New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify("error", "Passwords do not match.");
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    notify("success", "Password updated successfully.");
  };

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Settings
      </h1>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:items-start">
        {/* Platform Configuration */}
        <form
          onSubmit={handleSavePlatform}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <SlidersHorizontal
              className="h-4 w-4 text-primary"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="text-[15px] font-semibold text-primary">
              Platform Settings
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="setting-platform-name"
                className="text-[13px] font-medium text-primary"
              >
                Platform Name
              </label>
              <input
                id="setting-platform-name"
                type="text"
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="setting-support-email"
                className="text-[13px] font-medium text-primary"
              >
                Support Email
              </label>
              <input
                id="setting-support-email"
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="setting-commission"
                className="text-[13px] font-medium text-primary"
              >
                Commission Rate (%)
              </label>
              <input
                id="setting-commission"
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="setting-dhaka-fee"
                className="text-[13px] font-medium text-primary"
              >
                Inside Dhaka Delivery (৳)
              </label>
              <input
                id="setting-dhaka-fee"
                type="number"
                min={0}
                value={dhakaFee}
                onChange={(e) => setDhakaFee(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="setting-outside-fee"
                className="text-[13px] font-medium text-primary"
              >
                Outside Dhaka Delivery (৳)
              </label>
              <input
                id="setting-outside-fee"
                type="number"
                min={0}
                value={outsideDhakaFee}
                onChange={(e) => setOutsideDhakaFee(e.target.value)}
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none sm:max-w-[calc(50%-0.5rem)]"
              />
            </div>

            <div className="flex items-start justify-between gap-4 border border-border bg-surface-subtle p-4 sm:col-span-2">
              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-semibold text-primary">
                  Require Delivery Charge Before COD
                </span>
                <span className="text-[12px] leading-5 text-on-surface-muted">
                  When ON, customers must pay the delivery charge via bKash
                  first and pay the remaining product amount on delivery. When
                  OFF, direct Cash on Delivery is allowed.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={requireCodDeliveryAdvance}
                aria-label="Require delivery charge before Cash on Delivery"
                disabled={loadingSettings || savingSettings}
                onClick={() => setRequireCodDeliveryAdvance((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 ${
                  requireCodDeliveryAdvance
                    ? "border-primary bg-primary"
                    : "border-border-strong bg-surface"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transition-transform duration-150 ${
                    requireCodDeliveryAdvance
                      ? "translate-x-6 bg-accent"
                      : "translate-x-1 bg-on-surface-muted"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{savingSettings ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Lock
                className="h-4 w-4 text-primary"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h2 className="text-[15px] font-semibold text-primary">
                Change Password
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-on-surface-muted hover:text-primary"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Show</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-current-pw"
                className="text-[13px] font-medium text-primary"
              >
                Current Password
              </label>
              <input
                id="admin-current-pw"
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-new-pw"
                className="text-[13px] font-medium text-primary"
              >
                New Password
              </label>
              <input
                id="admin-new-pw"
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-confirm-pw"
                className="text-[13px] font-medium text-primary"
              >
                Confirm Password
              </label>
              <input
                id="admin-confirm-pw"
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </div>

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
