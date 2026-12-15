import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Help & Support — TRADEVERSE",
  description: "Support channels, common questions, and grievance procedures for TRADEVERSE.",
};

export default function HelpSupportPage() {
  return <LegalPageView slug="help-support" />;
}
