import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Admin Sign In — Kinun Admin",
};

export default function AdminLoginPage() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <div className="mb-1 h-[2px] w-10 bg-accent" aria-hidden="true" />
        <h1 className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-primary">
          Admin Sign In
        </h1>
        <p className="text-[14px] text-on-surface-muted">
          Access the Kinun platform control panel.
        </p>
      </div>

      <Link
        href="/"
        className="inline-flex h-11 w-full items-center justify-center bg-primary text-[14px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
      >
        Open Dashboard
      </Link>
    </div>
  );
}
