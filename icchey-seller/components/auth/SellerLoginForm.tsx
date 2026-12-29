"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import {
  useSellerAuth,
  type SellerUser,
} from "@/components/auth/SellerAuthContext";
import { ApiError, apiRequest } from "@/lib/api";

interface AuthResponse {
  user: SellerUser;
  accessToken: string;
}

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

function isValidEmailOrPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  const digits = trimmed.replace(/[^\d]/g, "");
  return digits.length >= 10 && digits.length <= 14;
}

export function SellerLoginForm() {
  const router = useRouter();
  const { user, isLoading, accessError, setUser, clearAccessError } =
    useSellerAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [showOtpStep, setShowOtpStep] = useState(false);
  const [otp, setOtp] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [resendTimer, setResendTimer] = useState(0);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user && user.role === "SELLER") {
      router.replace(user.storeStatus === "APPROVED" ? "/" : "/pending");
    }
  }, [isLoading, user, router]);

  useEffect(() => {
    if (!showOtpStep || resendTimer <= 0) return;
    const id = window.setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [showOtpStep, resendTimer]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setUnverifiedEmail(null);
    clearAccessError();

    if (!isValidEmailOrPhone(identifier)) {
      setError("Please enter a valid email address or mobile number.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<AuthResponse>("/auth/seller/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });

      if (result.user.role !== "SELLER") {
        setError("Access denied. This portal is restricted to seller accounts.");
        return;
      }

      setUser(result.user);
      setIsSuccess(true);
      const nextRoute = result.user.storeStatus === "APPROVED" ? "/" : "/pending";
      window.setTimeout(() => {
        router.replace(nextRoute);
      }, 600);
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED" && err.email) {
        setUnverifiedEmail(err.email);
        setError(err.message);
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartVerification = async () => {
    if (!unverifiedEmail) return;
    setError(null);
    setInfo(null);
    setIsSubmitting(true);
    try {
      const result = await apiRequest<{ message: string }>(
        "/auth/resend-verification",
        {
          method: "POST",
          body: JSON.stringify({ email: unverifiedEmail }),
        }
      );
      setOtp(Array(OTP_LENGTH).fill(""));
      setResendTimer(RESEND_SECONDS);
      setInfo(result.message);
      setShowOtpStep(true);
    } catch (err) {
      setShowOtpStep(true);
      if (err instanceof ApiError) {
        setInfo(err.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!unverifiedEmail) return;
    setError(null);

    const code = otp.join("");
    if (code.length !== OTP_LENGTH) {
      setError(`Please enter all ${OTP_LENGTH} digits of the verification code.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<AuthResponse>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: unverifiedEmail, code }),
      });

      if (result.user.role !== "SELLER") {
        await apiRequest("/auth/logout", { method: "POST" }).catch(() => undefined);
        setShowOtpStep(false);
        setError("Access denied. This portal is restricted to seller accounts.");
        return;
      }

      setUser(result.user);
      setIsSuccess(true);
      const nextRoute = result.user.storeStatus === "APPROVED" ? "/" : "/pending";
      window.setTimeout(() => {
        router.replace(nextRoute);
      }, 600);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Verification failed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-container text-success">
          <Check className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-primary">
          Welcome Back
        </h1>
        <p className="text-[14px] text-on-surface-muted">
          Opening your seller dashboard...
        </p>
      </div>
    );
  }

  if (showOtpStep && unverifiedEmail) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <div className="mb-1 h-[2px] w-8 bg-accent" aria-hidden="true" />
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary">
            Verify Your Email
          </h1>
          <p className="text-[14px] leading-5 text-on-surface-muted">
            Enter the 6-digit code sent to{" "}
            <span className="font-medium text-primary">{unverifiedEmail}</span>.
          </p>
        </div>

        <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-5">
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
              <span>Verify & Sign In</span>
            )}
          </button>

          <div className="flex items-center justify-between text-[13px]">
            <button
              type="button"
              onClick={() => {
                setShowOtpStep(false);
                setError(null);
                setInfo(null);
              }}
              className="cursor-pointer font-medium text-on-surface-muted transition-colors hover:text-primary"
            >
              Back to Sign In
            </button>
            <button
              type="button"
              onClick={handleStartVerification}
              disabled={resendTimer > 0 || isSubmitting}
              className="cursor-pointer font-medium text-primary underline underline-offset-4 transition-colors hover:text-accent disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
            >
              {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend OTP"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const visibleError = error ?? accessError;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <div className="mb-1 h-[2px] w-8 bg-accent" aria-hidden="true" />
        <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-primary">
          Seller Sign In
        </h1>
        <p className="text-[14px] leading-5 text-on-surface-muted">
          Manage your products, orders, and payouts on Icchey.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {visibleError && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-lg border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium leading-5 text-error-text"
          >
            <span>{visibleError}</span>
            {unverifiedEmail && (
              <button
                type="button"
                onClick={handleStartVerification}
                disabled={isSubmitting}
                className="w-fit cursor-pointer text-[13px] font-semibold text-primary underline underline-offset-4 hover:text-accent"
              >
                Send OTP & Verify Email
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="seller-identifier"
            className="text-[13px] font-medium text-primary"
          >
            Email or Mobile Number
          </label>
          <input
            id="seller-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="seller@icchey.live or 017XXXXXXXX"
            disabled={isSubmitting}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="seller-password"
              className="text-[13px] font-medium text-primary"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-[12px] font-medium text-on-surface-muted transition-colors hover:text-primary"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="seller-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg border border-border bg-surface pl-3.5 pr-11 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              disabled={isSubmitting}
              className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-r-lg text-on-surface-muted transition-colors hover:text-primary"
            >
              {showPassword ? (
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
          className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>
      </form>

      <p className="border-t border-border pt-5 text-center text-[13px] text-on-surface-muted">
        New to selling on Icchey?{" "}
        <Link
          href="/register"
          className="font-semibold text-primary underline underline-offset-4 transition-colors hover:text-accent"
        >
          Create Seller Account
        </Link>
      </p>
    </div>
  );
}
