import Link from "next/link";
import { ArrowRight, Zap } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { CountdownTimer } from "@/components/ui/CountdownTimer";
import { FlashDealCard } from "@/components/ui/FlashDealCard";
import { FLASH_DEALS } from "@/data/home";

export function FlashDealsSection() {
  return (
    <section id="flash-deals">
      <Container>
      <div className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-container text-on-accent-container">
                <Zap className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-primary md:text-[26px] md:leading-8">
                Flash Deals
              </h2>
            </div>

            <CountdownTimer />
          </div>

          <Link
            href="#flash-deals"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[14px] font-semibold leading-5 text-primary transition-opacity duration-150 ease-out hover:opacity-75"
          >
            <span>Shop All Flash Deals</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          {FLASH_DEALS.map((deal, index) => (
            <FlashDealCard key={deal.id} product={deal} index={index} />
          ))}
        </div>
      </div>
      </Container>
    </section>
  );
}
