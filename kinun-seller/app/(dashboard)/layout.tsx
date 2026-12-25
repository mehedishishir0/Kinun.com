import { SellerShell } from "@/components/layout/SellerShell";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <SellerShell>{children}</SellerShell>;
}
