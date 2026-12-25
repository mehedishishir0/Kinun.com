"use client";

import { useState, type FormEvent } from "react";
import { Container } from "@/components/ui/Container";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail("");
  };

  return (
    <section aria-label="Newsletter subscription">
      <Container className="py-10 md:py-12">
      <div className="flex flex-col gap-6 rounded-lg bg-primary p-6 md:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
        <div className="flex max-w-[552px] flex-col gap-1">
          <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-on-primary md:text-[26px] md:leading-8">
            Get Flash Deal Alerts &amp; New Store Drops
          </h2>
          <p className="text-[14px] font-normal leading-5 text-on-primary/80">
            Join 120,000+ shoppers receiving weekly curated picks and
            early-access coupons.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto"
        >
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (submitted) setSubmitted(false);
            }}
            placeholder={
              submitted ? "Thanks for subscribing!" : "Enter your email address"
            }
            className="h-[46px] w-full rounded-lg border border-border bg-surface px-4 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:flex-1 lg:w-[288px]"
          />
          <button
            type="submit"
            className="h-[46px] shrink-0 cursor-pointer rounded-lg bg-accent px-6 text-[14px] font-semibold leading-5 text-on-accent transition-opacity duration-150 ease-out hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-on-primary"
          >
            Subscribe
          </button>
        </form>
      </div>
      </Container>
    </section>
  );
}
