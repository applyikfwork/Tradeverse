import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Cookie Policy — TRADEVERSE",
  description: "How TRADEVERSE uses essential authentication cookies and optional preference controls.",
};

export default function CookiePolicyPage() {
  return <LegalPageView slug="cookie-policy" />;
}
