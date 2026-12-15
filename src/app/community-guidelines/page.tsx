import type { Metadata } from "next";
import { LegalPageView } from "@/components/legal/LegalPageView";

export const metadata: Metadata = {
  title: "Community Guidelines — TRADEVERSE",
  description: "Rules for respectful and honest participation across TRADEVERSE Social Hub and Clubs.",
};

export default function CommunityGuidelinesPage() {
  return <LegalPageView slug="community-guidelines" />;
}
