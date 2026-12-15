import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Financial Disclaimer — TRADEVERSE",
  description: "TRADEVERSE is a virtual financial simulation and does not provide financial, investment, or brokerage advice.",
};

export default function FinancialDisclaimerPage() {
  return <LegalPageView slug="financial-disclaimer" />;
}
