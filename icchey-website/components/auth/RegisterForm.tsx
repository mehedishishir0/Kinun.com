"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Phone } from "lucide-react";
import { useAuth, type AuthUser } from "@/components/auth/AuthContext";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { ApiError, apiRequest } from "@/lib/api";

type RegisterStep = "details" | "verify-email" | "done";

interface RegisterResponse {
  message: string;
  email: string;
  requiresVerification: true;
}

interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

export function RegisterForm() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [step, setStep] = useState<RegisterStep>("details");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [verifyEmailAddress, setVerifyEmailAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [resendTimer, setResendTimer] = useState(0);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (step !== "verify-email" || resendTimer <= 0) return;
    const id = window.setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, resendTimer]);

  const handleRegisterSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    if (!firstName.trim()) {
      setError("Please enter your first name.");
      return;
    }
    if (!lastName.trim()) {
      setError("Please enter your last name.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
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

    setIsSubmitting(true);
    try {
      const result = await apiRequest<RegisterResponse>("/auth/register", {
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
      setStep("verify-email");
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED" && err.email) {
        setVerifyEmailAddress(err.email);
        setOtp(Array(OTP_LENGTH).fill(""));
        setInfo(
          "This email is already registered but not verified. Enter your OTP or request a new code."
        );
        setStep("verify-email");
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to create account. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const code = otp.join("");
    if (code.length < OTP_LENGTH) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<AuthResponse>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({
          email: verifyEmailAddress,
          code,
        }),
      });
      setUser(result.user);
      setStep("done");
      window.setTimeout(() => {
        router.push("/");
      }, 900);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Verification failed. Please try again."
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
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not resend verification code."
      );
    }
  };

  const handleSocialUnavailable = () => {
    setError("Social sign up will be available soon. Please register with email.");
  };

  return (
    <div className="flex flex-col gap-7">
      {step !== "done" && (
        <div
          className="flex items-center gap-2"
          aria-label={`Step ${step === "details" ? 1 : 2} of 2`}
        >
          <span className="h-[3px] flex-1 bg-primary" />
          <span
            className={`h-[3px] flex-1 transition-colors duration-200 ${
              step === "verify-email" ? "bg-primary" : "bg-border"
            }`}
          />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <div className="mb-1 h-[2px] w-10 bg-accent" aria-hidden="true" />
        <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.025em] text-primary sm:text-[38px]">
          {step === "details"
            ? "Create Account"
            : step === "verify-email"
              ? "Verify Your Email"
              : "Account Verified"}
        </h1>
        <p className="text-[15px] leading-6 text-on-surface-muted">
          {step === "details"
            ? "Enter your details to get started."
            : step === "verify-email"
              ? `Enter the 6-digit code sent to ${verifyEmailAddress}.`
              : "Your email is verified and you are signed in."}
        </p>
      </div>

      {step === "done" && (
        <div
          role="status"
          className="flex items-center gap-2.5 border border-success/20 bg-success-container px-4 py-3.5 text-[14px] font-medium text-success-text"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Email verified successfully. Redirecting...</span>
        </div>
      )}

      {step === "details" && (
        <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div
              role="alert"
              className="border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error-text"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="register-first-name"
                className="text-[13px] font-medium text-primary"
              >
                First Name
              </label>
              <input
                id="register-first-name"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => {
                  setFirstName(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="Arif"
                className="h-12 w-full border border-border-strong bg-surface px-4 text-[14px] text-on-surface placeholder:text-on-surface-muted transition-colors duration-150 ease-out focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="register-last-name"
                className="text-[13px] font-medium text-primary"
              >
                Last Name
              </label>
              <input
                id="register-last-name"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => {
                  setLastName(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="Rahman"
                className="h-12 w-full border border-border-strong bg-surface px-4 text-[14px] text-on-surface placeholder:text-on-surface-muted transition-colors duration-150 ease-out focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="register-email"
              className="text-[13px] font-medium text-primary"
            >
              Email
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              className="h-12 w-full border border-border-strong bg-surface px-4 text-[14px] text-on-surface placeholder:text-on-surface-muted transition-colors duration-150 ease-out focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="register-phone"
              className="text-[13px] font-medium text-primary"
            >
              Mobile Number
            </label>
            <div className="flex h-12 items-center border border-border-strong bg-surface px-4 transition-colors duration-150 ease-out focus-within:border-primary">
              <Phone
                className="h-4 w-4 shrink-0 text-on-surface-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="register-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="01XXXXXXXXX"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="register-password"
              className="text-[13px] font-medium text-primary"
            >
              Password
            </label>
            <div className="flex h-12 items-center border border-border-strong bg-surface px-4 transition-colors duration-150 ease-out focus-within:border-primary">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="••••••••"
                className="h-full min-w-0 flex-1 bg-transparent pr-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="cursor-pointer text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary"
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
            className="mt-2 inline-flex h-12 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? "Sending verification code..." : "Create Account"}
          </button>

          <SocialAuthButtons mode="signup" onClick={handleSocialUnavailable} />

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[13px] text-on-surface-muted">
              Already have an account?
            </span>
            <Link
              href="/login"
              className="text-[13px] font-medium text-primary underline underline-offset-4 transition-colors duration-150 ease-out hover:text-accent"
            >
              Sign in
            </Link>
          </div>
        </form>
      )}

      {step === "verify-email" && (
        <form onSubmit={handleVerifyEmail} className="flex flex-col gap-5" noValidate>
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
            <span className="text-[13px] font-medium text-primary">
              Verification OTP
            </span>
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
                  setStep("details");
                  setError(null);
                  setInfo(null);
                }}
                className="cursor-pointer text-[13px] font-medium text-on-surface-muted underline underline-offset-4 transition-colors duration-150 ease-out hover:text-primary"
              >
                Change email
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
            {isSubmitting ? "Verifying..." : "Verify & Activate Account"}
          </button>
        </form>
      )}
    </div>
  );
}
