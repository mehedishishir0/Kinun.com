import {
  Headphones,
  Layers,
  Lock,
  RotateCcw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { Container } from "@/components/ui/Container";
import { WHY_SHOP_FEATURES } from "@/data/home";
import type { FeatureIconKey } from "@/types/marketplace";

const FEATURE_ICONS: Record<FeatureIconKey, LucideIcon> = {
  verified: ShieldCheck,
  payments: Lock,
  returns: RotateCcw,
  support: Headphones,
  choices: Layers,
};

export function WhyShopSection() {
  return (
    <section aria-label="Why shop with us">
      <Container>
      <div className="rounded-lg border border-border bg-surface p-5 shadow-card md:p-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {WHY_SHOP_FEATURES.map((feature) => {
            const Icon = FEATURE_ICONS[feature.icon];
            return (
              <div key={feature.id} className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-[15px] font-semibold leading-[22px] text-primary">
                    {feature.title}
                  </h3>
                  <p className="text-[13px] font-normal leading-[18px] text-on-surface-muted">
                    {feature.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      </Container>
    </section>
  );
}
