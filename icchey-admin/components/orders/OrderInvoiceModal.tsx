"use client";

import { useMemo, useState } from "react";
import { FileText, Package, Printer, X } from "lucide-react";
import { formatTaka } from "@/lib/format";

export interface InvoiceOrderItem {
  id: string;
  title: string;
  image?: string;
  qty: number;
  unitPrice: number;
  originalPrice: number;
  isFlashDeal?: boolean;
  variants: Record<string, string>;
}

export interface InvoiceOrderData {
  orderNumber: string;
  groupCode: string;
  sellerName: string;
  paymentMethod: "COD" | "BKASH";
  paymentStatus: string;
  bkashTrxId: string | null;
  subtotal: number;
  voucherDiscount: number;
  deliveryFee: number;
  totalAmount: number;
  advancePaidAmount?: number;
  dueAmount?: number;
  promoCode: string | null;
  customerName: string;
  customerPhone: string;
  district: string;
  upazila: string;
  street: string;
  addressLabel: string;
  items: InvoiceOrderItem[];
  createdAt: string;
}

type PrintFormat = "a4" | "label";

// Standard Code 39 bar/space width patterns (n = narrow, w = wide)
const CODE39_MAP: Record<string, string> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  "*": "nwnnwnwnn",
};

function Code39Barcode({
  value,
  height = 40,
}: {
  value: string;
  height?: number;
}) {
  const { bars, totalWidth } = useMemo(() => {
    const clean = value
      .toUpperCase()
      .split("")
      .filter((ch) => Boolean(CODE39_MAP[ch]) && ch !== "*")
      .join("");
    const encoded = `*${clean || "ORDER"}*`;
    const narrow = 1.4;
    const wide = 3.4;
    const rects: Array<{ x: number; w: number }> = [];
    let x = 4;

    for (let c = 0; c < encoded.length; c += 1) {
      const pattern = CODE39_MAP[encoded[c]];
      if (!pattern) continue;
      for (let i = 0; i < pattern.length; i += 1) {
        const w = pattern[i] === "w" ? wide : narrow;
        if (i % 2 === 0) {
          rects.push({ x, w });
        }
        x += w;
      }
      x += narrow; // inter-character gap
    }
    return { bars: rects, totalWidth: x + 4 };
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${height}`}
      className="block w-full max-w-[260px]"
      style={{ height }}
      aria-label={`Barcode ${value}`}
      role="img"
    >
      <rect x={0} y={0} width={totalWidth} height={height} fill="#FFFFFF" />
      {bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={0}
          width={bar.w}
          height={height}
          fill="#0F172A"
        />
      ))}
    </svg>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getDueAmount(order: InvoiceOrderData): number {
  if (order.paymentStatus === "PAID") return 0;
  if (typeof order.dueAmount === "number") return Math.max(0, order.dueAmount);
  const advance = Number(order.advancePaidAmount ?? 0);
  return Math.max(0, order.totalAmount - advance);
}

function getPaymentLabel(order: InvoiceOrderData): string {
  if (order.paymentMethod === "BKASH") {
    return order.paymentStatus === "PAID"
      ? "bKash (PAID)"
      : `bKash (${order.paymentStatus})`;
  }
  if (order.paymentStatus === "PARTIAL") {
    return "COD · Delivery Paid";
  }
  if (order.paymentStatus === "PAID") {
    return "COD (PAID)";
  }
  return "Cash on Delivery";
}

interface OrderInvoiceModalProps {
  order: InvoiceOrderData;
  onClose: () => void;
}

export function OrderInvoiceModal({ order, onClose }: OrderInvoiceModalProps) {
  const [format, setFormat] = useState<PrintFormat>("a4");

  const dueAmount = getDueAmount(order);
  const advancePaid = Math.max(0, Number(order.advancePaidAmount ?? 0));
  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0);
  const isDhaka = order.district.trim().toLowerCase() === "dhaka";
  const paymentLabel = getPaymentLabel(order);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-primary/65"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${order.orderNumber}`}
    >
      {/* Top Action Bar (hidden when printing) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[14px] font-semibold text-primary tabular-nums">
            Invoice · {order.orderNumber}
          </span>
          <div className="flex items-center border border-border bg-surface-subtle p-0.5">
            <button
              type="button"
              onClick={() => setFormat("a4")}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-[12px] font-semibold transition-colors ${
                format === "a4"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-primary"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              A4 Invoice
            </button>
            <button
              type="button"
              onClick={() => setFormat("label")}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 px-3 text-[12px] font-semibold transition-colors ${
                format === "label"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-primary"
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              Parcel Label (4×6&quot;)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice preview"
            className="flex h-9 w-9 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8">
        <div
          id="icchey-printable-invoice"
          data-print-format={format}
          className={`mx-auto bg-white text-[#0F172A] shadow-card-hover ${
            format === "a4"
              ? "w-full max-w-[794px] border border-[#E7E5E4] p-7 sm:p-10"
              : "w-full max-w-[400px] border-2 border-[#0F172A] p-5"
          }`}
        >
          {format === "a4" ? (
            /* ==================== A4 INVOICE ==================== */
            <div className="flex flex-col gap-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b-2 border-[#0F172A] pb-5">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    <img
                      src="/logo.png"
                      alt="Icchey"
                      className="h-10 w-auto object-contain"
                    />
                  </div>
                  <div className="h-[2px] w-12 bg-[#C8A24A]" />
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#4B5563]">
                    Official Marketplace Order Invoice
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 text-right tabular-nums">
                  <span className="bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
                    INVOICE
                  </span>
                  <p className="text-[18px] font-bold tracking-[-0.02em] text-[#0F172A]">
                    {order.orderNumber}
                  </p>
                  <p className="text-[12px] text-[#4B5563]">
                    Order Ref: <strong className="text-[#0F172A]">{order.groupCode}</strong>
                  </p>
                  <p className="text-[12px] text-[#4B5563]">
                    Date: {formatDateTime(order.createdAt)}
                  </p>
                </div>
              </div>

              {/* Meta Strip: Barcode + Status */}
              <div className="flex flex-wrap items-center justify-between gap-4 border border-[#E7E5E4] bg-[#FAF8F5] px-4 py-3">
                <div className="flex flex-col gap-1">
                  <Code39Barcode value={order.orderNumber} height={38} />
                  <span className="text-[10px] font-semibold tracking-[0.14em] text-[#4B5563] tabular-nums">
                    {order.orderNumber}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-right tabular-nums">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5563]">
                      Delivery Zone
                    </p>
                    <p className="mt-0.5 text-[13px] font-bold text-[#0F172A]">
                      {isDhaka ? "Inside Dhaka" : "Outside Dhaka"}
                    </p>
                  </div>
                  <div className="h-8 w-px bg-[#E7E5E4]" />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5563]">
                      Payment
                    </p>
                    <p className="mt-0.5 text-[13px] font-bold text-[#0F172A]">
                      {paymentLabel}
                    </p>
                    {order.bkashTrxId && (
                      <p className="text-[11px] text-[#4B5563]">
                        TrxID: {order.bkashTrxId}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* From / Ship To */}
              <div className="grid grid-cols-2 gap-4">
                <div className="border border-[#E7E5E4] p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#C8A24A]">
                    Sold By (From)
                  </p>
                  <p className="mt-1.5 text-[15px] font-bold text-[#0F172A]">
                    {order.sellerName}
                  </p>
                  <p className="mt-1 text-[12px] text-[#4B5563]">
                    Verified Merchant · Icchey Marketplace
                  </p>
                  <p className="mt-2 text-[11px] text-[#4B5563] tabular-nums">
                    Total Items: <strong className="text-[#0F172A]">{totalQty}</strong>
                  </p>
                </div>

                <div className="border border-[#0F172A]/20 bg-[#FAF8F5]/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#C8A24A]">
                      Ship To (Customer)
                    </p>
                    <span className="border border-[#E7E5E4] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5563]">
                      {order.addressLabel || "Home"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[15px] font-bold text-[#0F172A]">
                    {order.customerName}
                  </p>
                  <p className="mt-0.5 text-[14px] font-bold text-[#0F172A] tabular-nums">
                    {order.customerPhone}
                  </p>
                  <p className="mt-1 text-[12px] leading-5 text-[#1F2937]">
                    {order.street}
                    <br />
                    {order.upazila}, {order.district}
                  </p>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full border-collapse border border-[#E7E5E4] text-left text-[12px]">
                <thead>
                  <tr className="bg-[#0F172A] text-[10px] font-semibold uppercase tracking-[0.06em] text-white">
                    <th className="w-8 px-3 py-2.5 text-center">#</th>
                    <th className="px-3 py-2.5">Product Description</th>
                    <th className="w-16 px-3 py-2.5 text-center">Qty</th>
                    <th className="w-24 px-3 py-2.5 text-right">Unit Price</th>
                    <th className="w-28 px-3 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4] tabular-nums">
                  {order.items.map((item, idx) => {
                    const variantText = Object.entries(item.variants ?? {})
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(" · ");
                    return (
                      <tr key={item.id}>
                        <td className="px-3 py-3 text-center text-[#4B5563]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            {item.image && (
                              <img
                                src={item.image}
                                alt={item.title}
                                className="h-10 w-10 shrink-0 border border-[#E7E5E4] object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0F172A] leading-4">
                                {item.title}
                              </p>
                              {(variantText || item.isFlashDeal) && (
                                <p className="mt-0.5 text-[11px] text-[#4B5563]">
                                  {variantText}
                                  {variantText && item.isFlashDeal ? " · " : ""}
                                  {item.isFlashDeal ? "Flash Deal" : ""}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-[#0F172A]">
                          {item.qty}
                        </td>
                        <td className="px-3 py-3 text-right text-[#1F2937]">
                          {formatTaka(item.unitPrice)}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-[#0F172A]">
                          {formatTaka(item.unitPrice * item.qty)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Totals + Cash Collection Box */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col justify-between border border-dashed border-[#0F172A]/40 bg-[#FAF8F5] p-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5563]">
                      Courier / Rider Collection Amount
                    </p>
                    <p className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-[#0F172A] tabular-nums">
                      {dueAmount > 0 ? formatTaka(dueAmount) : "PAID · ৳0"}
                    </p>
                    <p className="mt-1 text-[11px] text-[#4B5563]">
                      {dueAmount > 0
                        ? "Please collect this exact cash amount from the customer upon delivery."
                        : "Order is fully paid online. Do not collect cash on delivery."}
                    </p>
                  </div>
                  <div className="mt-4 border-t border-[#E7E5E4] pt-2 text-[10px] text-[#4B5563]">
                    Attach this invoice securely on the outside of the parcel.
                  </div>
                </div>

                <dl className="flex flex-col gap-2 border border-[#E7E5E4] p-4 text-[12px] tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-[#4B5563]">Subtotal ({totalQty} items)</dt>
                    <dd className="font-medium text-[#0F172A]">
                      {formatTaka(order.subtotal)}
                    </dd>
                  </div>
                  {order.voucherDiscount > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-[#4B5563]">
                        Discount {order.promoCode ? `(${order.promoCode})` : ""}
                      </dt>
                      <dd className="font-medium text-[#14532D]">
                        -{formatTaka(order.voucherDiscount)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-[#4B5563]">Delivery Fee</dt>
                    <dd className="font-medium text-[#0F172A]">
                      {order.deliveryFee === 0
                        ? "Free"
                        : formatTaka(order.deliveryFee)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E7E5E4] pt-2 text-[14px] font-bold text-[#0F172A]">
                    <dt>Grand Total</dt>
                    <dd>{formatTaka(order.totalAmount)}</dd>
                  </div>
                  {advancePaid > 0 && (
                    <div className="flex justify-between text-[#14532D]">
                      <dt>Advance Paid (bKash)</dt>
                      <dd className="font-semibold">-{formatTaka(advancePaid)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t-2 border-[#0F172A] pt-2 text-[14px] font-bold text-[#0F172A]">
                    <dt>Amount Due on Delivery</dt>
                    <dd>{formatTaka(dueAmount)}</dd>
                  </div>
                </dl>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[#E7E5E4] pt-4 text-[11px] text-[#4B5563]">
                <div className="max-w-[440px] leading-5">
                  <p className="font-semibold text-[#0F172A]">
                    Thank you for shopping with Icchey!
                  </p>
                  <p>
                    Please inspect your parcel in front of the delivery rider. For
                    any support or returns, contact us via the Icchey app with your
                    order number <strong className="text-[#0F172A]">{order.orderNumber}</strong>.
                  </p>
                </div>
                <div className="text-right">
                  <div className="mb-1 h-px w-36 bg-[#0F172A]/40" />
                  <p className="text-[10px] font-semibold uppercase tracking-[0.06em]">
                    Authorized Signature
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* ==================== 4x6 PARCEL LABEL STICKER ==================== */
            <div className="flex flex-col gap-3 text-[#0F172A]">
              {/* Brand + Zone */}
              <div className="flex items-center justify-between gap-2 border-b-2 border-[#0F172A] pb-2.5">
                <img
                  src="/logo.png"
                  alt="Icchey"
                  className="h-8 w-auto object-contain"
                />
                <span className="bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                  {isDhaka ? "INSIDE DHAKA" : "OUTSIDE DHAKA"}
                </span>
              </div>

              {/* Barcode */}
              <div className="flex flex-col items-center border-b-2 border-[#0F172A] pb-2.5">
                <Code39Barcode value={order.orderNumber} height={46} />
                <p className="mt-1 text-[14px] font-bold tracking-[0.08em] tabular-nums">
                  {order.orderNumber}
                </p>
                <p className="text-[10px] font-medium text-[#4B5563] tabular-nums">
                  Ref: {order.groupCode} · {formatDate(order.createdAt)}
                </p>
              </div>

              {/* SHIP TO (Big & clear for rider) */}
              <div className="border-b-2 border-[#0F172A] pb-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#4B5563]">
                  DELIVER TO:
                </p>
                <p className="mt-0.5 text-[18px] font-bold leading-6 text-[#0F172A]">
                  {order.customerName}
                </p>
                <p className="mt-1 text-[20px] font-bold tracking-[0.02em] text-[#0F172A] tabular-nums">
                  {order.customerPhone}
                </p>
                <p className="mt-1.5 text-[13px] font-medium leading-5 text-[#1F2937]">
                  {order.street}
                  <br />
                  {order.upazila}, <strong>{order.district}</strong>
                </p>
              </div>

              {/* COD COLLECT BOX */}
              <div
                className={`border-2 border-[#0F172A] p-3 text-center ${
                  dueAmount > 0 ? "bg-[#F5EEDB]" : "bg-[#DCFCE7]"
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.12em]">
                  {dueAmount > 0 ? "CASH ON DELIVERY · COLLECT" : "PREPAID · DO NOT COLLECT"}
                </p>
                <p className="mt-0.5 text-[28px] font-bold leading-tight tracking-[-0.02em] tabular-nums">
                  {dueAmount > 0 ? formatTaka(dueAmount) : "PAID · ৳0"}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold">
                  {paymentLabel}
                  {order.bkashTrxId ? ` · TrxID: ${order.bkashTrxId}` : ""}
                </p>
              </div>

              {/* FROM + Item Checklist */}
              <div className="grid grid-cols-1 gap-2 border-b border-dashed border-[#0F172A]/40 pb-2.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4B5563]">FROM:</span>
                  <strong className="text-right text-[#0F172A]">
                    {order.sellerName}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4B5563]">ITEMS ({totalQty}):</span>
                  <span className="text-right font-semibold text-[#0F172A]">
                    {order.items
                      .map((i) => `${i.qty}× ${i.title}`)
                      .join(", ")
                      .slice(0, 90)}
                  </span>
                </div>
              </div>

              {/* Bottom tagline */}
              <p className="text-center text-[10px] font-medium text-[#4B5563]">
                Handle with care · Check parcel in front of delivery rider
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
