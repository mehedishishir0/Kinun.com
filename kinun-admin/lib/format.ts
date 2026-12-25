export function formatTaka(amount: number): string {
  const safeAmount = Math.max(0, Math.round(amount));
  return `৳${new Intl.NumberFormat("en-IN").format(safeAmount)}`;
}
