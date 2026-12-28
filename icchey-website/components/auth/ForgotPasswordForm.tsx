"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, Eye, EyeOff } from "lucide-react";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { ApiError, apiRequest } from "@/lib/api";

type ResetStep = "identifier" | "otp" | "new-password" | "done";

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

function isValidEmailOrPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  const digits = trimmed.replace(/[^\d]/g, "");
  return digits.length >= 10 && digits.length <= 14;
}

export function ForgotPasswordForm() {
  const [step, setStep] = useState<ResetStep>("identifier");
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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

  const activeStepIndex =
    step === "identifier" ? 1 : step === "otp" ? 2 : step === "new-password" ? 3 : 4;

  const handleIdentifierSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
      setInfo(result.message);
      setResendTimer(RESEND_SECONDS);
      setStep("otp");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not send OTP code."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    const code = otp.join("");
    if (code.length < OTP_LENGTH) {
      setError("Please enter the 6-digit OTP code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<{ resetToken: string }>(
        "/auth/verify-otp",
        {
          method: "POST",
          body: JSON.stringify({ identifier: identifier.trim(), code }),
        }
      );
      setResetToken(result.resetToken);
      setStep("new-password");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Invalid or expired OTP code."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setError(null);
    setInfo(null);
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
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not resend OTP code."
      );
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!resetToken) {
      setError("Reset session expired. Please request a new OTP.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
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
      setError(
        err instanceof ApiError ? err.message : "Could not reset password."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-7">
      {step !== "done" && (
        <div className="flex items-center gap-2" aria-label={`Step ${activeStepIndex} of 3`}>
          {[1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-[3px] flex-1 transition-colors duration-200 ${
                idx <= activeStepIndex ? "bg-primary" : "bg-border"
              }`}
            />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <div className="mb-1 h-[2px] w-10 bg-accent" aria-hidden="true" />
        <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.025em] text-primary sm:text-[38px]">
          {step === "identifier"
            ? "Reset Password"
            : step === "otp"
              ? "Verify OTP"
              : step === "new-password"
                ? "New Password"
                : "Password Updated"}
        </h1>
        <p className="text-[15px] leading-6 text-on-surface-muted">
          {step === "identifier"
            ? "Enter your email or mobile number to receive an OTP."
            : step === "otp"
              ? `Enter the 6-digit code sent to ${identifier.trim()}.`
              : step === "new-password"
                ? "Choose a strong new password for your account."
                : "Your password has been reset successfully."}
        </p>
      </div>

      {step === "identifier" && (
        <form onSubmit={handleIdentifierSubmit} className="flex flex-col gap-5" noValidate>
          {error && (
            <div
              role="alert"
              className="border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error-text"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reset-identifier"
              className="text-[13px] font-medium text-primary"
            >
              Email or Mobile Number
            </label>
            <input
              id="reset-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(event) => {
                setIdentifier(event.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter email or phone number"
              className="h-12 w-full border border-border-strong bg-surface px-4 text-[14px] text-on-surface placeholder:text-on-surface-muted transition-colors duration-150 ease-out focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-12 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? "Sending OTP..." : "Send OTP"}
          </button>

          <Link
            href="/login"
            className="text-center text-[13px] font-medium text-on-surface-muted underline underline-offset-4 transition-colors duration-150 ease-out hover:text-primary"
          >
            Back to Sign In
          </Link>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerifyOtp} className="flex flex-col gap-5" noValidate>
          {info && (
            <div
              role="status"
              className="border border-border bg-surface-subtle px-3.5 py-2.5 text-[13px] text-on-surface"
            >
              {info}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error-text"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-primary">OTP Code</span>
            <OtpCodeInput
              value={otp}
              onChange={setOtp}
              length={OTP_LENGTH}
              onClearError={() => error && setError(null)}
            />

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep("identifier");
                  setError(null);
                  setInfo(null);
                }}
                className="cursor-pointer text-[13px] font-medium text-on-surface-muted underline underline-offset-4 transition-colors duration-150 ease-out hover:text-primary"
              >
                Change
              </button>

              <button
                type="button"
                disabled={resendTimer > 0}
                onClick={handleResendOtp}
                className="cursor-pointer text-[13px] font-medium text-primary underline underline-offset-4 transition-colors duration-150 ease-out hover:text-accent disabled:cursor-not-allowed disabled:text-on-surface-muted disabled:no-underline tabular-nums"
              >
                {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend OTP"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-12 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? "Verifying..." : "Verify OTP"}
          </button>
        </form>
      )}

      {step === "new-password" && (
        <form onSubmit={handleResetPassword} className="flex flex-col gap-4" noValidate>
          {error && (
            <div
              role="alert"
              className="border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error-text"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reset-new-password"
              className="text-[13px] font-medium text-primary"
            >
              New Password
            </label>
            <div className="flex h-12 items-center border border-border-strong bg-surface px-4 transition-colors duration-150 ease-out focus-within:border-primary">
              <input
                id="reset-new-password"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="••••••••"
                className="h-full min-w-0 flex-1 bg-transparent pr-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? "Hide password" : "Show password"}
                className="cursor-pointer text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reset-confirm-password"
              className="text-[13px] font-medium text-primary"
            >
              Confirm Password
            </label>
            <div className="flex h-12 items-center border border-border-strong bg-surface px-4 transition-colors duration-150 ease-out focus-within:border-primary">
              <input
                id="reset-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="••••••••"
                className="h-full min-w-0 flex-1 bg-transparent pr-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                className="cursor-pointer text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex h-12 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? "Updating..." : "Reset Password"}
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="flex flex-col gap-5">
          <div
            role="status"
            className="flex items-center gap-2.5 border border-success/20 bg-success-container px-4 py-3.5 text-[14px] font-medium text-success-text"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>You can now sign in with your new password.</span>
          </div>

          <Link
            href="/login"
            className="inline-flex h-12 w-full items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover"
          >
            Back to Sign In
          </Link>
        </div>
      )}
    </div>
  );
}
