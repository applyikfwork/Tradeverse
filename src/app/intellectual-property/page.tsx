import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Intellectual Property Policy — TRADEVERSE",
  description: "Ownership and licensing of TRADEVERSE brand assets, software, and user-generated content.",
};

export default function IntellectualPropertyPage() {
  return <LegalPageView slug="intellectual-property" />;
}
