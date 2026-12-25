"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Phone } from "lucide-react";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";

export function RegisterForm() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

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
    window.setTimeout(() => {
      setIsSubmitting(false);
      setIsSuccess(true);
      window.setTimeout(() => {
        router.push("/login");
      }, 950);
    }, 500);
  };

  const handleSocialSignUp = () => {
    setError(null);
    setIsSuccess(true);
    window.setTimeout(() => {
      router.push("/");
    }, 850);
  };

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <div className="mb-1 h-[2px] w-10 bg-accent" aria-hidden="true" />
        <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.025em] text-primary sm:text-[38px]">
          Create Account
        </h1>
        <p className="text-[15px] leading-6 text-on-surface-muted">
          Enter your details to get started.
        </p>
      </div>

      {isSuccess ? (
        <div
          role="status"
          className="flex items-center gap-2.5 border border-success/20 bg-success-container px-4 py-3.5 text-[14px] font-medium text-success-text"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Account created successfully. Redirecting...</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div
              role="alert"
              className="border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error-text"
            >
              {error}
            </div>
          )}

          {/* First Name & Last Name */}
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

          {/* Email */}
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

          {/* Mobile Number */}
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

          {/* Password */}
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

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex h-12 w-full cursor-pointer items-center justify-center bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? "Creating account..." : "Create Account"}
          </button>

          {/* Social Sign Up Buttons */}
          <SocialAuthButtons mode="signup" onClick={handleSocialSignUp} />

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
    </div>
  );
}
