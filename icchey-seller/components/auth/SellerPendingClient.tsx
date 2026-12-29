"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useSellerAuth, type SellerUser } from "@/components/auth/SellerAuthContext";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { apiRequest } from "@/lib/api";

export function SellerPendingClient() {
  const router = useRouter();
  const { user, isLoading, setUser, logout } = useSellerAuth();
  const [isChecking, setIsChecking] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!user || user.role !== "SELLER") {
      router.replace("/login");
      return;
    }
    if (user.storeStatus === "APPROVED") {
      router.replace("/");
    }
  }, [isLoading, user, router]);

  const handleCheckStatus = async () => {
    setIsChecking(true);
    setStatusNote(null);
    try {
      const fresh = await apiRequest<SellerUser>("/auth/seller/me", {
        method: "GET",
      });
      setUser(fresh);
      if (fresh.storeStatus === "APPROVED") {
        router.replace("/");
        return;
      }
      if (fresh.storeStatus === "PENDING") {
        setStatusNote(
          "Still pending admin review. Please check back in a little while."
        );
      }
    } catch {
      setStatusNote("Could not check status right now. Please try again.");
    } finally {
      setIsChecking(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    router.replace("/login");
  };

  if (isLoading || !user || user.role !== "SELLER" || user.storeStatus === "APPROVED") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-[13px] font-medium text-on-surface-muted">
            Checking your seller account...
          </p>
        </div>
      </div>
    );
  }

  const status = user.storeStatus ?? "PENDING";
  const displayName = user.storeName?.trim() || `${user.firstName} ${user.lastName}`.trim();

  const isRejected = status === "REJECTED";
  const isSuspended = status === "SUSPENDED";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-[540px] border border-border border-t-2 border-t-primary bg-surface shadow-card">
        {/* Brand Header */}
        <div className="flex flex-col items-center gap-3 border-b border-border px-6 py-7 text-center sm:px-8">
          <BrandLogo />
          <div className="h-[2px] w-12 bg-accent" aria-hidden="true" />
        </div>

        {/* Status Content */}
        <div className="flex flex-col items-center gap-5 px-6 py-8 text-center sm:px-10">
          {isRejected ? (
            <div className="flex h-14 w-14 items-center justify-center border border-error/30 bg-error-container text-error">
              <XCircle className="h-7 w-7" strokeWidth={1.75} />
            </div>
          ) : isSuspended ? (
            <div className="flex h-14 w-14 items-center justify-center border border-error/30 bg-error-container text-error">
              <Ban className="h-7 w-7" strokeWidth={1.75} />
            </div>
          ) : (
            <div className="flex h-14 w-14 items-center justify-center border border-accent/40 bg-accent-container text-on-accent-container">
              <Clock className="h-7 w-7" strokeWidth={1.75} />
            </div>
          )}

          <span
            className={`px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.05em] ${
              isRejected || isSuspended
                ? "bg-error-container text-error-text"
                : "bg-accent-container text-on-accent-container"
            }`}
          >
            {isRejected
              ? "Application Rejected"
              : isSuspended
                ? "Store Suspended"
                : "Pending Admin Approval"}
          </span>

          <div className="flex flex-col gap-2">
            <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary sm:text-[24px]">
              {isRejected
                ? "Your seller application was not approved"
                : isSuspended
                  ? "Your store is currently suspended"
                  : `Congratulations, ${user.firstName}!`}
            </h1>
            <p className="text-[14px] leading-6 text-on-surface-muted">
              {isRejected
                ? `Our admin team reviewed your application for ${displayName} and could not approve it at this time. Please contact support for details.`
                : isSuspended
                  ? `Your store (${displayName}) has been suspended by an administrator. You cannot access the seller dashboard until it is reinstated.`
                  : `Your email has been successfully verified and your seller account for ${displayName} is now under admin review. Please wait a short while — you will receive a congratulations email as soon as your account is approved.`}
            </p>
          </div>

          {!isRejected && !isSuspended && (
            <div className="flex w-full items-start gap-2.5 border border-border bg-background px-4 py-3.5 text-left text-[13px] text-on-surface">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-success"
                strokeWidth={1.75}
              />
              <span>
                Email verified (<span className="font-medium text-primary">{user.email}</span>).
                Once approved by our admin team, your full seller dashboard will unlock automatically.
              </span>
            </div>
          )}

          {user.rejectionReason && (isRejected || isSuspended) && (
            <div className="w-full border border-error/25 bg-error-container px-4 py-3 text-left text-[13px] text-error-text">
              <span className="font-semibold">Admin note:</span>{" "}
              {user.rejectionReason}
            </div>
          )}

          {statusNote && !isRejected && !isSuspended && (
            <p className="text-[12px] font-medium text-on-surface-muted">
              {statusNote}
            </p>
          )}

          {/* Actions */}
          <div className="flex w-full flex-col gap-2.5 pt-1 sm:flex-row sm:justify-center">
            {!isRejected && !isSuspended && (
              <button
                type="button"
                disabled={isChecking}
                onClick={() => void handleCheckStatus()}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isChecking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span>{isChecking ? "Checking..." : "Check Approval Status"}</span>
              </button>
            )}

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={() => void handleLogout()}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 border border-border-strong bg-surface px-5 text-[13px] font-semibold text-primary transition-colors hover:border-primary disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              <span>{isLoggingOut ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
