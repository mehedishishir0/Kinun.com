import type { Metadata } from "next";
import { ReviewsClient } from "@/components/account/ReviewsClient";

export const metadata: Metadata = {
  title: "My Reviews — Veloce Market",
};

export default function AccountReviewsPage() {
  return <ReviewsClient />;
}
