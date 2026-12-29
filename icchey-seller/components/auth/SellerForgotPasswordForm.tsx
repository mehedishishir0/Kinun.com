"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { ApiError, apiRequest } from "@/lib/api";

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

function isValidEmailOrPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  const digits = trimmed.replace(/[^\d]/g, "");
  return digits.length >= 10 && digits.length <= 14;
}

export function SellerForgotPasswordForm() {
  const [step, setStep] = useState<"identify" | "otp" | "reset" | "done">(
    "identify"
  );
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (step !== "otp" || resendTimer <= 0) return;
    const id = window.setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, resendTimer]);

  const handleRequestOtp = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setError(null);
    setInfo(null);

    if (!isValidEmailOrPhone(identifier)) {
      setError("Please enter a valid email address or mobile number.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<{ message: string }>(
        "/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ identifier: identifier.trim() }),
        }
      );
      setOtp(Array(OTP_LENGTH).fill(""));
      setResendTimer(RESEND_SECONDS);
      setInfo(result.message);
      setStep("otp");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to send reset code. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const code = otp.join("");
    if (code.length !== OTP_LENGTH) {
      setError(`Please enter all ${OTP_LENGTH} digits of the OTP code.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<{ resetToken: string }>("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), code }),
      });
      setResetToken(result.resetToken);
      setInfo(null);
      setStep("reset");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Invalid or expired OTP code.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ resetToken, newPassword }),
      });
      setStep("done");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to reset password. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step === "done") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-container text-success">
          <Check className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-primary">
          Password Updated
        </h1>
        <p className="text-[14px] text-on-surface-muted">
          Your seller account password has been reset. You can now sign in with your
          new password.
        </p>
        <Link
          href="/login"
          className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          Back to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <div className="mb-1 h-[2px] w-8 bg-accent" aria-hidden="true" />
        <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-primary">
          {step === "identify" && "Reset Password"}
          {step === "otp" && "Enter OTP Code"}
          {step === "reset" && "Create New Password"}
        </h1>
        <p className="text-[14px] leading-5 text-on-surface-muted">
          {step === "identify" &&
            "Enter your seller email or mobile number to receive a 6-digit OTP."}
          {step === "otp" && (
            <>
              Enter the code sent for{" "}
              <span className="font-medium text-primary">{identifier.trim()}</span>.
            </>
          )}
          {step === "reset" && "Choose a strong new password for your store account."}
        </p>
      </div>

      {info && (
        <div className="rounded-lg border border-border bg-surface-subtle px-3.5 py-2.5 text-[13px] text-on-surface">
          {info}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error-text"
        >
          {error}
        </div>
      )}

      {step === "identify" && (
        <form onSubmit={handleRequestOtp} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="seller-reset-identifier"
              className="text-[13px] font-medium text-primary"
            >
              Email or Mobile Number
            </label>
            <input
              id="seller-reset-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="seller@icchey.live or 017XXXXXXXX"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Sending OTP...</span>
              </>
            ) : (
              <span>Send OTP Code</span>
            )}
          </button>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-5">
          <OtpCodeInput
            value={otp}
            onChange={setOtp}
            length={OTP_LENGTH}
            onClearError={() => setError(null)}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verifying...</span>
              </>
            ) : (
              <span>Verify OTP</span>
            )}
          </button>

          <div className="flex items-center justify-between text-[13px]">
            <button
              type="button"
              onClick={() => {
                setStep("identify");
                setError(null);
                setInfo(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-on-surface-muted hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Change Email</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRequestOtp()}
              disabled={resendTimer > 0 || isSubmitting}
              className="cursor-pointer font-medium text-primary underline underline-offset-4 hover:text-accent disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
            >
              {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend OTP"}
            </button>
          </div>
        </form>
      )}

      {step === "reset" && (
        <form
          onSubmit={handleResetPassword}
          noValidate
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="seller-new-password"
              className="text-[13px] font-medium text-primary"
            >
              New Password
            </label>
            <div className="relative">
              <input
                id="seller-new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                disabled={isSubmitting}
                className="h-11 w-full rounded-lg border border-border bg-surface pl-3.5 pr-11 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-r-lg text-on-surface-muted hover:text-primary"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="seller-confirm-new-password"
              className="text-[13px] font-medium text-primary"
            >
              Confirm New Password
            </label>
            <input
              id="seller-confirm-new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Reset Password</span>
            )}
          </button>
        </form>
      )}

      <p className="border-t border-border pt-5 text-center text-[13px] text-on-surface-muted">
        Remember your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary underline underline-offset-4 transition-colors hover:text-accent"
        >
          Back to Sign In
        </Link>
      </p>
    </div>
  );
}
