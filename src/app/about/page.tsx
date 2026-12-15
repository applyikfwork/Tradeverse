import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "About TRADEVERSE — Virtual Financial Simulation",
  description: "Learn about TRADEVERSE, our India-first ₹0 start philosophy, and our interconnected simulation modules.",
};

export default function AboutPage() {
  return <LegalPageView slug="about" />;
}
