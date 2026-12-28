"use client";

import Link from "next/link";
import { User } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";

export function HeaderAuthLink() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <span
        aria-hidden="true"
        className="hidden h-4 w-12 animate-pulse bg-surface-subtle sm:inline-flex"
      />
    );
  }

  if (user) {
    return (
      <Link
        href="/account"
        className="hidden items-center gap-1.5 whitespace-nowrap text-[12px] font-medium leading-4 tracking-[0.25px] text-primary transition-colors duration-150 ease-out hover:text-accent sm:inline-flex"
      >
        <User className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        <span>{user.firstName}</span>
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      className="hidden whitespace-nowrap text-[12px] font-medium leading-4 tracking-[0.25px] text-on-surface transition-colors duration-150 ease-out hover:text-primary sm:inline-flex"
    >
      Sign In
    </Link>
  );
}
