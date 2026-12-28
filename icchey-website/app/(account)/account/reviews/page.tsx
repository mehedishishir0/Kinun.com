import type { Metadata } from "next";
import { ReviewsClient } from "@/components/account/ReviewsClient";

export const metadata: Metadata = {
  title: "My Reviews",
};

export default function AccountReviewsPage() {
  return <ReviewsClient />;
}
