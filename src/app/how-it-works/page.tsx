import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "How It Works — TRADEVERSE",
  description: "How the TRADEVERSE economy connects Academy, Tradeverse Bank, Trading Arena, and Empire.",
};

export default function HowItWorksPage() {
  return <LegalPageView slug="how-it-works" />;
}
