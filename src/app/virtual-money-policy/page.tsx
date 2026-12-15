import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Virtual Money Policy — TRADEVERSE",
  description: "All ₹ balances, loans, profits, and assets in TRADEVERSE are fictional in-game units with no cash value.",
};

export default function VirtualMoneyPolicyPage() {
  return <LegalPageView slug="virtual-money-policy" />;
}
