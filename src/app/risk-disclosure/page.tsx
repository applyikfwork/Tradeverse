import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Risk Disclosure — TRADEVERSE",
  description: "Important risk disclosure comparing simulated trading inside TRADEVERSE to real-world markets.",
};

export default function RiskDisclosurePage() {
  return <LegalPageView slug="risk-disclosure" />;
}
