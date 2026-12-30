"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Heart, Minus, Plus, ShoppingCart, Star } from "lucide-react";
import { formatTaka, useCart } from "@/components/cart/CartContext";
import type { ProductDetail } from "@/types/marketplace";

interface ProductInfoCardProps {
  product: ProductDetail;
}

export function ProductInfoCard({ product }: ProductInfoCardProps) {
  const router = useRouter();
  const { addItem, savedSlugs, toggleWishlist } = useCart();
  const [selectedOptions, setSelectedOptions] = useState<Record<string, number>>(
    () =>
      Object.fromEntries(product.variants.map((variant) => [variant.name, 0]))
  );
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const wishlisted = savedSlugs.includes(product.slug);

  const selectedVariantLabels = useMemo(
    () =>
      Object.fromEntries(
        product.variants.map((variant) => {
          const option = variant.options[selectedOptions[variant.name] ?? 0];
          return [variant.name, option?.displayLabel ?? option?.label ?? ""];
        })
      ),
    [product.variants, selectedOptions]
  );

  // Match exact variant combination from backend (works for Color+Size, Weight kg, RAM/Storage, etc.)
  const matchedCombination = useMemo(() => {
    const combos = product.variantCombinations;
    if (!combos || combos.length === 0) return null;
    if (product.variants.length === 0) return combos[0];

    const exact = combos.find((combo) =>
      product.variants.every((group) => {
        const chosen = selectedVariantLabels[group.name];
        return combo.attrs[group.name] === chosen;
      })
    );
    return exact ?? null;
  }, [product.variantCombinations, product.variants, selectedVariantLabels]);

  const hasVariantCombos = Boolean(
    product.variantCombinations && product.variantCombinations.length > 0
  );
  const isCombinationMissing =
    hasVariantCombos && product.variants.length > 0 && !matchedCombination;

  // Dynamic price & original price (respecting active Flash Deal price if lower!)
  const pricing = useMemo(() => {
    if (!matchedCombination) {
      const hasDiscount =
        product.originalPrice &&
        product.originalPrice !== product.price &&
        Boolean(product.savings);
      return {
        displayPrice: product.price,
        displayOriginal: hasDiscount ? product.originalPrice : null,
        savingsText: hasDiscount ? product.savings : null,
        discountPercent: 0,
        stock: product.stockCount,
        sku: null as string | null,
        isFlash: false,
      };
    }

    const regularPrice = matchedCombination.price;
    const baseEffective =
      matchedCombination.salePrice !== null && matchedCombination.salePrice > 0
        ? matchedCombination.salePrice
        : regularPrice;

    const isFlash = Boolean(
      product.activeFlashPrice !== null &&
        product.activeFlashPrice !== undefined &&
        product.activeFlashPrice > 0 &&
        product.activeFlashPrice < baseEffective
    );
    const effective = isFlash
      ? (product.activeFlashPrice as number)
      : baseEffective;

    const hasDiscount = regularPrice > effective && effective > 0;
    const savingsAmount = hasDiscount ? regularPrice - effective : 0;
    const discountPercent = hasDiscount
      ? Math.round(((regularPrice - effective) / regularPrice) * 100)
      : 0;

    return {
      displayPrice: formatTaka(effective),
      displayOriginal: hasDiscount ? formatTaka(regularPrice) : null,
      savingsText: hasDiscount
        ? `${formatTaka(savingsAmount)} (-${discountPercent}%)`
        : null,
      discountPercent,
      stock: matchedCombination.stock,
      sku: matchedCombination.sku || null,
      isFlash,
    };
  }, [matchedCombination, product]);

  const isOutOfStock = isCombinationMissing || pricing.stock <= 0;
  const maxQty = Math.max(1, pricing.stock);
  const safeQuantity = Math.min(quantity, maxQty);

  const buildCartProduct = (): ProductDetail => ({
    ...product,
    price: pricing.displayPrice,
    originalPrice: pricing.displayOriginal ?? pricing.displayPrice,
    stockCount: pricing.stock,
  });

  const handleAddToCart = async () => {
    if (isOutOfStock) return;
    try {
      const ok = await addItem({
        product: buildCartProduct(),
        variantId: matchedCombination?.id ?? null,
        variants: selectedVariantLabels,
        quantity: safeQuantity,
      });
      if (!ok) return;
      setAddedToCart(true);
      window.setTimeout(() => setAddedToCart(false), 1800);
    } catch {
      // handled cleanly by cart context
    }
  };

  const handleBuyNow = async () => {
    if (isOutOfStock) return;
    try {
      const ok = await addItem({
        product: buildCartProduct(),
        variantId: matchedCombination?.id ?? null,
        variants: selectedVariantLabels,
        quantity: safeQuantity,
      });
      if (!ok) return;
      router.push("/cart");
    } catch {
      // handled cleanly by cart context
    }
  };

  return (
    <div className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isCombinationMissing ? (
            <span className="bg-error-container px-2.5 py-0.5 text-[12px] font-semibold leading-4 text-error-text">
              Unavailable Combination
            </span>
          ) : pricing.stock > 0 ? (
            <span className="bg-success-container px-2.5 py-0.5 text-[12px] font-semibold leading-4 text-success-text tabular-nums">
              In Stock &middot; {pricing.stock} units left
            </span>
          ) : (
            <span className="bg-error-container px-2.5 py-0.5 text-[12px] font-semibold leading-4 text-error-text">
              Out of Stock
            </span>
          )}
          {pricing.isFlash && (
            <span className="bg-accent-container px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.3px] text-on-accent-container">
              Flash Deal
            </span>
          )}
          <span className="text-[13px] text-on-surface-muted tabular-nums">
            {product.soldCount}
          </span>
        </div>

        <h1 className="text-[22px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[26px] sm:leading-9">
          {product.title}
        </h1>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, index) => (
                <Star
                  key={index}
                  className="h-4 w-4 fill-accent text-accent"
                  strokeWidth={1.5}
                />
              ))}
            </div>
            <span className="text-[13px] font-semibold text-primary tabular-nums">
              {product.rating}
            </span>
            <Link
              href="#reviews"
              className="text-[13px] font-medium text-on-surface-muted transition-colors duration-150 ease-out hover:text-primary tabular-nums"
            >
              ({product.reviewCount} reviews)
            </Link>
          </div>
          {product.brand && (
            <span className="text-[12px] text-on-surface-muted">
              Brand:{" "}
              <strong className="font-semibold text-primary">
                {product.brand}
              </strong>
            </span>
          )}
          {pricing.sku && (
            <span className="text-[12px] text-on-surface-muted tabular-nums">
              SKU: {pricing.sku}
            </span>
          )}
        </div>
      </div>

      {/* Price Block */}
      <div className="flex flex-wrap items-baseline gap-2.5 border-t border-border pt-4 tabular-nums">
        <span className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[30px]">
          {pricing.displayPrice}
        </span>
        {pricing.displayOriginal && (
          <span className="text-[15px] font-normal text-on-surface-muted line-through">
            {pricing.displayOriginal}
          </span>
        )}
        {pricing.savingsText && (
          <span className="bg-error-container px-2 py-0.5 text-[12px] font-semibold leading-4 text-error-text">
            Save {pricing.savingsText}
          </span>
        )}
      </div>

      {/* Dynamic Category Variants */}
      {product.variants.length > 0 && (
        <div className="flex flex-col gap-3">
          {product.variants.map((variant) => {
            const activeIndex = selectedOptions[variant.name] ?? 0;
            const activeOption = variant.options[activeIndex];
            return (
              <div key={variant.name} className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-primary">
                  {variant.name}:{" "}
                  <span className="font-normal text-on-surface-muted">
                    {activeOption?.displayLabel ?? activeOption?.label}
                  </span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {variant.options.map((option, optionIndex) => {
                    const isActive = optionIndex === activeIndex;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() =>
                          setSelectedOptions((prev) => ({
                            ...prev,
                            [variant.name]: optionIndex,
                          }))
                        }
                        aria-pressed={isActive}
                        className={`cursor-pointer px-3 py-1.5 text-[13px] font-medium leading-4 transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          isActive
                            ? "border-2 border-primary bg-surface text-primary"
                            : "border border-border bg-surface text-on-surface hover:border-primary"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-3 pt-2">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-medium text-primary">Quantity</span>
          <div className="inline-flex h-[38px] items-center border border-border bg-surface">
            <button
              type="button"
              disabled={isOutOfStock || safeQuantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="flex h-full w-9 cursor-pointer items-center justify-center text-on-surface transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="w-10 text-center text-[14px] font-medium text-primary tabular-nums">
              {isOutOfStock ? 0 : safeQuantity}
            </span>
            <button
              type="button"
              disabled={isOutOfStock || safeQuantity >= maxQty}
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              aria-label="Increase quantity"
              className="flex h-full w-9 cursor-pointer items-center justify-center text-on-surface transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => void handleAddToCart()}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 bg-primary px-4 text-[14px] font-semibold text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isOutOfStock ? (
              <span>
                {isCombinationMissing ? "Unavailable" : "Out of Stock"}
              </span>
            ) : addedToCart ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Added to Cart</span>
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                <span>Add to Cart</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => void handleBuyNow()}
            className="inline-flex h-11 cursor-pointer items-center justify-center bg-accent px-4 text-[14px] font-semibold text-on-accent transition-opacity duration-150 ease-out hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Buy Now
          </button>
        </div>

        <button
          type="button"
          onClick={() => toggleWishlist(product.slug)}
          aria-pressed={wishlisted}
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 border border-border bg-surface px-4 text-[13px] font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Heart
            className={`h-4 w-4 ${wishlisted ? "fill-error text-error" : ""}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{wishlisted ? "Saved to Wishlist" : "Add to Wishlist"}</span>
        </button>
      </div>
    </div>
  );
}
