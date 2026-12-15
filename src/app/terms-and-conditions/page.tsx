import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Terms & Conditions — TRADEVERSE",
  description: "Terms & Conditions governing use of the TRADEVERSE virtual financial simulation platform.",
};

export default function TermsPage() {
  return <LegalPageView slug="terms-and-conditions" />;
}
