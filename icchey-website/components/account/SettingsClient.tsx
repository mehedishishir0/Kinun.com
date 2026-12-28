"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import { Camera, Check, Eye, EyeOff, Trash2, Upload, X } from "lucide-react";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function SettingsClient() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("Arif");
  const [lastName, setLastName] = useState("Rahman");
  const [email, setEmail] = useState("arif@example.com");
  const [phone, setPhone] = useState("01712345678");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [orderAlerts, setOrderAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [promoEmails, setPromoEmails] = useState(false);

  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = (tone: "success" | "error", message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ tone, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2800);
  };

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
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

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
        notify("success", "Profile photo updated.");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setAvatarUrl(null);
    notify("success", "Profile photo removed.");
  };

  const handleSaveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      notify("error", "Please fill in all required profile fields.");
      return;
    }
    notify("success", "Profile updated.");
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

  const initials = `${firstName[0] ?? "A"}${lastName[0] ?? "R"}`.toUpperCase();

  return (
    <div className="flex w-full flex-col gap-5">
      <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
        Profile &amp; Settings
      </h1>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Profile Info */}
        <form
          onSubmit={handleSaveProfile}
          className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          {/* Profile Photo Upload */}
          <div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden border border-border bg-primary">
              {avatarUrl ? (
                <Image
                  src={avatarUrl}
                  alt={`${firstName} ${lastName}`}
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
                onClick={() => fileInputRef.current?.click()}
                aria-label="Change profile photo"
                className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center border-l border-t border-border bg-surface text-primary transition-colors hover:bg-accent hover:text-on-accent"
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-primary">
                  {firstName} {lastName}
                </h2>
                <p className="text-[13px] text-on-surface-muted tabular-nums">
                  {phone}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary transition-colors hover:border-primary hover:bg-surface-subtle"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload Photo</span>
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border px-2.5 text-[12px] font-medium text-on-surface-muted transition-colors hover:border-error/40 hover:text-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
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
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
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
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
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
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 border border-border-strong bg-surface px-3.5 text-[14px] text-on-surface focus:border-primary focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center justify-center bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Save Changes
            </button>
          </div>
        </form>

        {/* Password */}
        <form
          onSubmit={handleUpdatePassword}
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
              className="inline-flex h-10 cursor-pointer items-center justify-center bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Update Password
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
          {[
            {
              label: "Order Updates",
              checked: orderAlerts,
              onToggle: () => setOrderAlerts((v) => !v),
            },
            {
              label: "SMS Alerts",
              checked: smsAlerts,
              onToggle: () => setSmsAlerts((v) => !v),
            },
            {
              label: "Promotional Emails",
              checked: promoEmails,
              onToggle: () => setPromoEmails((v) => !v),
            },
          ].map((pref) => (
            <div
              key={pref.label}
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
                  onClick={pref.onToggle}
                  className={`relative flex h-7 w-14 shrink-0 cursor-pointer items-center border-2 p-0.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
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
                      <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <X className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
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
