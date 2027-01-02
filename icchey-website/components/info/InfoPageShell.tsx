import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Container } from "@/components/ui/Container";

const INFO_NAV_GROUPS = [
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact Us", href: "/contact" },
      { label: "Seller Registration", href: "/sell" },
    ],
  },
  {
    title: "Customer Care",
    links: [
      { label: "Help Center", href: "/help" },
      { label: "Return & Refund Policy", href: "/returns" },
      { label: "Track Your Order", href: "/track-order" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
      { label: "Buyer Protection", href: "/buyer-protection" },
    ],
  },
];

interface InfoPageShellProps {
  title: string;
  subtitle: string;
  activeHref: string;
  updatedAt?: string;
  children: ReactNode;
}

export function InfoPageShell({
  title,
  subtitle,
  activeHref,
  updatedAt,
  children,
}: InfoPageShellProps) {
  return (
    <Container className="py-8 md:py-10">
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex items-center gap-1.5 text-[12px] text-on-surface-muted"
      >
        <Link href="/" className="transition-colors hover:text-primary">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-medium text-primary">{title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr] lg:items-start">
        <aside className="border border-border bg-surface p-3 shadow-card lg:sticky lg:top-24">
          <div className="flex flex-col gap-4">
            {INFO_NAV_GROUPS.map((group) => (
              <div key={group.title} className="flex flex-col gap-1">
                <p className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-on-surface-muted">
                  {group.title}
                </p>
                {group.links.map((link) => {
                  const isActive = link.href === activeHref;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`px-2.5 py-2 text-[13px] font-medium leading-4 transition-colors duration-150 ${
                        isActive
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        <article className="border border-border bg-surface p-6 shadow-card sm:p-8">
          <header className="border-b border-border pb-5">
            <div className="h-[2px] w-10 bg-accent" aria-hidden="true" />
            <h1 className="mt-3 text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
              {title}
            </h1>
            <p className="mt-1.5 text-[14px] leading-6 text-on-surface-muted">
              {subtitle}
            </p>
            {updatedAt && (
              <p className="mt-2 text-[12px] text-on-surface-muted">
                Last updated: {updatedAt}
              </p>
            )}
          </header>

          <div className="mt-6 flex flex-col gap-6 text-[14px] leading-6 text-on-surface">
            {children}
          </div>
        </article>
      </div>
    </Container>
  );
}

export function InfoSection({
  heading,
  children,
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-[16px] font-semibold leading-6 text-primary">
        {heading}
      </h2>
      <div className="flex flex-col gap-2 text-on-surface-muted">
        {children}
      </div>
    </section>
  );
}
