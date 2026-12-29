"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAdminAuth, type AdminUser } from "@/components/auth/AdminAuthContext";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ApiError, apiRequest } from "@/lib/api";

interface LoginResponse {
  user: AdminUser;
  accessToken: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminLoginForm() {
  const router = useRouter();
  const { user, isLoading, accessError, setUser, clearAccessError } =
    useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user && user.role === "ADMIN") {
      router.replace("/");
    }
  }, [isLoading, user, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    clearAccessError();

    const normalizedEmail = email.trim();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiRequest<LoginResponse>("/auth/admin/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: normalizedEmail,
          password,
        }),
      });

      if (result.user.role !== "ADMIN") {
        setError("Access denied. This portal is restricted to administrators.");
        return;
      }

      setUser(result.user);
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const visibleError = error ?? accessError;

  return (
    <div className="w-full max-w-[400px] rounded-lg border border-border bg-surface p-8 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.08)] sm:p-9">
      {/* Logo & Heading */}
      <div className="mb-8 flex flex-col items-center text-center">
        <BrandLogo centered href="" />
        <div className="mt-6 h-[2px] w-8 bg-accent" aria-hidden="true" />
        <h1 className="mt-4 text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary">
          Sign In
        </h1>
        <p className="mt-1.5 text-[14px] leading-5 text-on-surface-muted">
          Enter your credentials to access the control panel.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {visibleError && (
          <div
            role="alert"
            className="rounded-lg border border-error/20 bg-error-container px-3.5 py-2.5 text-[13px] font-medium leading-5 text-error-text"
          >
            {visibleError}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="admin-email"
            className="text-[13px] font-medium text-primary"
          >
            Email Address
          </label>
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@icchey.live"
            disabled={isSubmitting}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-muted/60 transition-colors focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="admin-password"
            className="text-[13px] font-medium text-primary"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="admin-password"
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
              className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-r-lg text-on-surface-muted transition-colors hover:text-primary disabled:cursor-not-allowed"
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

      <p className="mt-7 border-t border-border pt-5 text-center text-[12px] text-on-surface-muted">
        Authorized administrators only.
      </p>
    </div>
  );
}
