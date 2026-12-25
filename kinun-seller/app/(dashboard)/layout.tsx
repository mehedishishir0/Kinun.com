import { SellerShell } from "@/components/layout/SellerShell";
import { ProductsProvider } from "@/components/products/ProductsContext";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ProductsProvider>
      <SellerShell>{children}</SellerShell>
    </ProductsProvider>
  );
}
