"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import {
  AlertCircle,
  Camera,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAuth, type AuthUser } from "@/components/auth/AuthContext";
import { ApiError, apiRequest } from "@/lib/api";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

type PreferenceKey = "orderAlerts" | "smsAlerts" | "promoEmails";

export function SettingsClient() {
  const { user, setUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user?.avatarUrl ?? null
  );
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");

  const [orderAlerts, setOrderAlerts] = useState(user?.orderAlerts ?? true);
  const [smsAlerts, setSmsAlerts] = useState(user?.smsAlerts ?? true);
  const [promoEmails, setPromoEmails] = useState(user?.promoEmails ?? false);

  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [savingPrefKey, setSavingPrefKey] = useState<PreferenceKey | null>(null);

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ tone, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const applyProfile = useCallback(
    (profile: AuthUser) => {
      setAvatarUrl(profile.avatarUrl ?? null);
      setFirstName(profile.firstName ?? "");
      setLastName(profile.lastName ?? "");
      setEmail(profile.email ?? "");
      setPhone(profile.phone ?? "");
      setOrderAlerts(profile.orderAlerts ?? true);
      setSmsAlerts(profile.smsAlerts ?? true);
      setPromoEmails(profile.promoEmails ?? false);
      setUser(profile);
    },
    [setUser]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiRequest<{ user: AuthUser }>("/account/profile", {
          method: "GET",
        });
        if (!active) return;
        applyProfile(data.user);
      } catch {
        // Keep hydrated AuthContext user if network call fails
      } finally {
        if (active) setIsLoadingProfile(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyProfile]);

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      notify("error", "Please select a valid image file.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      notify("error", "Image size must be under 2 MB.");
      return;
    }

    const body = new FormData();
    body.append("file", file);

    setIsUploadingPhoto(true);
    try {
      const data = await apiRequest<{ user: AuthUser }>("/account/avatar", {
        method: "POST",
        body,
      });
      applyProfile(data.user);
      notify("success", "Profile photo updated.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not upload profile photo."
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!avatarUrl) return;
    setIsRemovingPhoto(true);
    try {
      const data = await apiRequest<{ user: AuthUser }>("/account/avatar", {
        method: "DELETE",
      });
      applyProfile(data.user);
      notify("success", "Profile photo removed.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError
          ? err.message
          : "Could not remove profile photo."
      );
    } finally {
      setIsRemovingPhoto(false);
    }
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      notify("error", "First name and last name are required.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const data = await apiRequest<{ user: AuthUser }>("/account/profile", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
        }),
      });
      applyProfile(data.user);
      notify("success", "Profile updated.");
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update profile."
      );
    } finally {
      setIsSavingProfile(false);
    }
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
    } catch (err) {
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not update password."
      );
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleTogglePreference = async (
    key: PreferenceKey,
    currentValue: boolean
  ) => {
    const nextValue = !currentValue;

    if (key === "orderAlerts") setOrderAlerts(nextValue);
    if (key === "smsAlerts") setSmsAlerts(nextValue);
    if (key === "promoEmails") setPromoEmails(nextValue);

    setSavingPrefKey(key);
    try {
      const data = await apiRequest<{ user: AuthUser }>(
        "/account/preferences",
        {
          method: "PATCH",
          body: JSON.stringify({ [key]: nextValue }),
        }
      );
      setUser(data.user);
      notify("success", "Preference saved.");
    } catch (err) {
      // Roll back optimistic toggle on error
      if (key === "orderAlerts") setOrderAlerts(currentValue);
      if (key === "smsAlerts") setSmsAlerts(currentValue);
      if (key === "promoEmails") setPromoEmails(currentValue);
      notify(
        "error",
        err instanceof ApiError ? err.message : "Could not save preference."
      );
    } finally {
      setSavingPrefKey(null);
    }
  };

  const initials =
    `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase() || "CU";

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Profile &amp; Settings
      </h1>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Profile Info */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          {/* Profile Photo Upload */}
          <div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden border border-border bg-primary">
              {avatarUrl ? (
                <Image
                  src={avatarUrl}
                  alt={`${firstName} ${lastName}`.trim() || "Profile"}
                  fill
                  unoptimized
                  sizes="80px"
                  className="object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[22px] font-semibold text-on-primary">
                  {initials}
                </span>
              )}

              <button
                type="button"
                disabled={isUploadingPhoto || isRemovingPhoto}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Change profile photo"
                className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center border-l border-t border-border bg-surface text-primary transition-colors hover:bg-accent hover:text-on-accent disabled:opacity-60"
              >
                {isUploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-primary">
                  {`${firstName} ${lastName}`.trim() || "Your Account"}
                </h2>
                <p className="text-[13px] text-on-surface-muted tabular-nums">
                  {phone || email}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => void handlePhotoChange(e)}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={isUploadingPhoto || isRemovingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary transition-colors hover:border-primary hover:bg-surface-subtle disabled:opacity-60"
                >
                  {isUploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isUploadingPhoto ? "Uploading..." : "Upload Photo"}
                  </span>
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    disabled={isRemovingPhoto || isUploadingPhoto}
                    onClick={() => void handleRemovePhoto()}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-2.5 text-[12px] font-medium text-on-surface-muted transition-colors hover:border-error/40 hover:text-error disabled:opacity-60"
                  >
                    {isRemovingPhoto ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="settings-first-name"
                className="text-[13px] font-medium text-primary"
              >
                First Name
              </label>
              <input
                id="settings-first-name"
                type="text"
                disabled={isLoadingProfile}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="settings-last-name"
                className="text-[13px] font-medium text-primary"
              >
                Last Name
              </label>
              <input
                id="settings-last-name"
                type="text"
                disabled={isLoadingProfile}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="settings-email"
                className="text-[13px] font-medium text-primary"
              >
                Email
              </label>
              <input
                id="settings-email"
                type="email"
                value={email}
                readOnly
                className="h-11 cursor-not-allowed border border-border bg-surface-subtle px-3.5 text-[14px] text-on-surface-muted focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="settings-phone"
                className="text-[13px] font-medium text-primary"
              >
                Mobile Number
              </label>
              <input
                id="settings-phone"
                type="tel"
                disabled={isLoadingProfile}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none tabular-nums disabled:opacity-60"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={isSavingProfile || isLoadingProfile}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSavingProfile && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{isSavingProfile ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>

        {/* Password */}
        <form
          onSubmit={(e) => void handleUpdatePassword(e)}
          className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h2 className="text-[16px] font-semibold text-primary">Password</h2>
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
              htmlFor="settings-current-pw"
              className="text-[13px] font-medium text-primary"
            >
              Current Password
            </label>
            <input
              id="settings-current-pw"
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="settings-new-pw"
              className="text-[13px] font-medium text-primary"
            >
              New Password
            </label>
            <input
              id="settings-new-pw"
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="settings-confirm-pw"
              className="text-[13px] font-medium text-primary"
            >
              Confirm Password
            </label>
            <input
              id="settings-confirm-pw"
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
      </div>

      {/* Preferences */}
      <section className="flex flex-col border border-border bg-surface shadow-card">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-[16px] font-semibold text-primary">Preferences</h2>
        </div>

        <div className="divide-y divide-border">
          {(
            [
              {
                key: "orderAlerts" as const,
                label: "Order Updates",
                checked: orderAlerts,
              },
              {
                key: "smsAlerts" as const,
                label: "SMS Alerts",
                checked: smsAlerts,
              },
              {
                key: "promoEmails" as const,
                label: "Promotional Emails",
                checked: promoEmails,
              },
            ]
          ).map((pref) => (
            <div
              key={pref.key}
              className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
            >
              <span className="text-[14px] font-medium text-on-surface">
                {pref.label}
              </span>

              <div className="flex items-center gap-3">
                <span
                  className={`w-7 text-right text-[12px] font-semibold uppercase tracking-[0.03em] ${
                    pref.checked ? "text-success-text" : "text-on-surface-muted"
                  }`}
                >
                  {pref.checked ? "On" : "Off"}
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={pref.checked}
                  aria-label={pref.label}
                  disabled={savingPrefKey === pref.key || isLoadingProfile}
                  onClick={() =>
                    void handleTogglePreference(pref.key, pref.checked)
                  }
                  className={`relative flex h-7 w-14 shrink-0 cursor-pointer items-center border-2 p-0.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                    pref.checked
                      ? "border-primary bg-primary"
                      : "border-border-strong bg-surface-subtle"
                  }`}
                >
                  <span
                    className={`flex h-full w-6 items-center justify-center transition-transform duration-150 ${
                      pref.checked
                        ? "translate-x-6 bg-surface text-primary"
                        : "translate-x-0 bg-on-surface-muted/75 text-on-primary"
                    }`}
                  >
                    {pref.checked ? (
                      <Check
                        className="h-3 w-3"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    ) : (
                      <X
                        className="h-3 w-3"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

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
