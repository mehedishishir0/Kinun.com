"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import {
  useSellerAuth,
  type SellerUser,
} from "@/components/auth/SellerAuthContext";
import { ApiError, apiRequest } from "@/lib/api";

interface RegisterResponse {
  message: string;
  email: string;
  requiresVerification: true;
}

interface AuthResponse {
  user: SellerUser;
  accessToken: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

export function SellerRegisterForm() {
  const router = useRouter();
  const { setUser } = useSellerAuth();

  const [step, setStep] = useState<"details" | "otp" | "done">("details");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifyEmailAddress, setVerifyEmailAddress] = useState("");
  const [otp, setOtp] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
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

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    if (!firstName.trim() || !lastName.trim()) {
      setError("Please enter your first and last name.");
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    const digits = phone.replace(/[^\d]/g, "");
    if (digits.length < 10 || digits.length > 14) {
      setError("Please enter a valid mobile number.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<RegisterResponse>("/auth/seller/register", {
        method: "POST",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }),
      });
      setVerifyEmailAddress(result.email);
      setOtp(Array(OTP_LENGTH).fill(""));
      setResendTimer(RESEND_SECONDS);
      setInfo(result.message);
      setStep("otp");
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED" && err.email) {
        setVerifyEmailAddress(err.email);
        setOtp(Array(OTP_LENGTH).fill(""));
        setInfo(err.message);
        setStep("otp");
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to create account. Please try again.");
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
      setError(`Please enter all ${OTP_LENGTH} digits of the verification code.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<AuthResponse>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: verifyEmailAddress, code }),
      });

      if (result.user.role !== "SELLER") {
        await apiRequest("/auth/logout", { method: "POST" }).catch(() => undefined);
        setStep("details");
        setError(
          "This email belongs to a non-seller account. Please use a different email."
        );
        return;
      }

      setUser(result.user);
      setStep("done");
      window.setTimeout(() => {
        router.replace(result.user.storeStatus === "APPROVED" ? "/" : "/pending");
      }, 900);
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

  const handleResendOtp = async () => {
    if (!verifyEmailAddress || resendTimer > 0) return;
    setError(null);
    setInfo(null);
    setIsSubmitting(true);
    try {
      const result = await apiRequest<{ message: string }>(
        "/auth/resend-verification",
        {
          method: "POST",
          body: JSON.stringify({ email: verifyEmailAddress }),
        }
      );
      setOtp(Array(OTP_LENGTH).fill(""));
      setResendTimer(RESEND_SECONDS);
      setInfo(result.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to resend code. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step === "done") {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-container text-success">
          <Check className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-primary">
          Seller Account Verified
        </h1>
        <p className="text-[14px] text-on-surface-muted">
          Redirecting you to your seller dashboard...
        </p>
      </div>
    );
  }

  if (step === "otp") {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <div className="mb-1 h-[2px] w-8 bg-accent" aria-hidden="true" />
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary">
            Verify Your Email
          </h1>
          <p className="text-[14px] leading-5 text-on-surface-muted">
            We sent a 6-digit verification code to{" "}
            <span className="font-medium text-primary">{verifyEmailAddress}</span>.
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
              <span>Verify Email & Continue</span>
            )}
          </button>

          <div className="flex items-center justify-between text-[13px]">
            <button
              type="button"
              onClick={() => {
                setStep("details");
                setError(null);
                setInfo(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-on-surface-muted transition-colors hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Details</span>
            </button>
            <button
              type="button"
              onClick={handleResendOtp}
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

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <div className="mb-1 h-[2px] w-8 bg-accent" aria-hidden="true" />
        <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-primary">
          Become a Seller
        </h1>
        <p className="text-[14px] leading-5 text-on-surface-muted">
          Launch your store and reach customers across Bangladesh.
        </p>
      </div>

      <form onSubmit={handleRegister} noValidate className="flex flex-col gap-3.5">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium leading-5 text-error-text"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="seller-first-name"
              className="text-[13px] font-medium text-primary"
            >
              First Name
            </label>
            <input
              id="seller-first-name"
              type="text"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Karim"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="seller-last-name"
              className="text-[13px] font-medium text-primary"
            >
              Last Name
            </label>
            <input
              id="seller-last-name"
              type="text"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Ahmed"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="seller-email"
            className="text-[13px] font-medium text-primary"
          >
            Email Address
          </label>
          <input
            id="seller-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@yourstore.com"
            disabled={isSubmitting}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="seller-phone"
            className="text-[13px] font-medium text-primary"
          >
            Mobile Number
          </label>
          <input
            id="seller-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="017XXXXXXXX"
            disabled={isSubmitting}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 tabular-nums transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="seller-reg-password"
              className="text-[13px] font-medium text-primary"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="seller-reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 chars"
                disabled={isSubmitting}
                className="h-11 w-full rounded-lg border border-border bg-surface pl-3.5 pr-10 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-0 top-0 flex h-11 w-10 cursor-pointer items-center justify-center rounded-r-lg text-on-surface-muted hover:text-primary"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="seller-confirm-password"
              className="text-[13px] font-medium text-primary"
            >
              Confirm Password
            </label>
            <input
              id="seller-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-1.5 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent text-[14px] font-semibold text-on-accent transition-opacity hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account...</span>
            </>
          ) : (
            <span>Create Seller Account</span>
          )}
        </button>
      </form>

      <p className="border-t border-border pt-4 text-center text-[13px] text-on-surface-muted">
        Already have a seller account?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary underline underline-offset-4 transition-colors hover:text-accent"
        >
          Sign In
        </Link>
      </p>
    </div>
  );
}
