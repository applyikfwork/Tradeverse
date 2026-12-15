import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Privacy Policy — TRADEVERSE",
  description: "How TRADEVERSE collects, stores, and protects account and simulation data using Supabase.",
};

export default function PrivacyPage() {
  return <LegalPageView slug="privacy-policy" />;
}
