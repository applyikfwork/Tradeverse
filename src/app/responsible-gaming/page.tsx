import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Responsible Gaming — TRADEVERSE",
  description: "Guidelines for healthy, balanced participation in the TRADEVERSE financial simulation.",
};

export default function ResponsibleGamingPage() {
  return <LegalPageView slug="responsible-gaming" />;
}
