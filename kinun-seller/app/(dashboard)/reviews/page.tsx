import type { Metadata } from "next";
import { ReviewsClient } from "@/components/reviews/ReviewsClient";

export const metadata: Metadata = {
  title: "Reviews — Kinun Seller",
};

export default function ReviewsPage() {
  return <ReviewsClient />;
}
