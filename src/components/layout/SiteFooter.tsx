import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { CookiePreferencesButton } from "@/components/legal/CookiePreferencesButton";
import { LEGAL_CONTACT_CONFIG } from "@/lib/legal/defaultDocuments";

const EXPLORE_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/trade", label: "Trading Arena" },
  { href: "/academy", label: "Academy" },
  { href: "/empire", label: "Empire" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/competitions", label: "Competitions" },
  { href: "/social", label: "Community" },
];

const PLATFORM_LINKS = [
  { href: "/about", label: "About TRADEVERSE" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/virtual-money-policy", label: "Virtual Money Disclaimer" },
  { href: "/responsible-gaming", label: "Responsible Gaming" },
  { href: "/community-guidelines", label: "Community Guidelines" },
  { href: "/help-support", label: "Help & Support" },
];

const LEGAL_LINKS = [
  { href: "/terms-and-conditions", label: "Terms & Conditions" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/risk-disclosure", label: "Risk Disclosure" },
  { href: "/financial-disclaimer", label: "Financial Disclaimer" },
  { href: "/cookie-policy", label: "Cookie Policy" },
  { href: "/intellectual-property", label: "Intellectual Property Policy" },
];

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-[#E4E9F2] text-[#111827] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* 5-Column Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          {/* 1. Brand Section */}
          <div className="lg:col-span-4 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BrandLogo size={36} />
              <div>
                <div className="font-extrabold text-sm tracking-tight text-[#111827]">
                  TRADEVERSE
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#C4912C]">
                  India • Virtual Financial Simulation
                </div>
              </div>
            </Link>
            <p className="text-sm font-semibold text-[#111827]">
              A virtual world to trade, learn, build and grow.
            </p>
            <p className="text-xs text-[#5B667A] leading-relaxed max-w-sm">
              Explore financial markets, manage a virtual empire and experience a simulated financial journey.
            </p>
          </div>

          {/* 2. Explore */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
              Explore
            </h3>
            <ul className="space-y-2 text-xs text-[#5B667A]">
              {EXPLORE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="hover:text-[#2B59E6] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Platform */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
              Platform
            </h3>
            <ul className="space-y-2 text-xs text-[#5B667A]">
              {PLATFORM_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="hover:text-[#2B59E6] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 4. Legal */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
              Legal
            </h3>
            <ul className="space-y-2 text-xs text-[#5B667A]">
              {LEGAL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="hover:text-[#2B59E6] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 5. Contact (Configurable Placeholders Only) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
              Contact
            </h3>
            <div className="space-y-2.5 text-xs text-[#5B667A]">
              <div>
                <div className="font-semibold text-[#111827]">Support</div>
                <div className="break-all">
                  {LEGAL_CONTACT_CONFIG.supportEmail}
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#111827]">
                  Legal Enquiries
                </div>
                <div className="break-all">
                  {LEGAL_CONTACT_CONFIG.legalEmail}
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#111827]">
                  Grievance Officer
                </div>
                <div>{LEGAL_CONTACT_CONFIG.grievancePlaceholder}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Concise Core Disclaimer */}
        <div className="rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] p-4 text-xs text-[#5B667A] leading-relaxed">
          TRADEVERSE is a virtual financial simulation and entertainment platform. All balances, trades, loans, assets, profits, losses and financial activities displayed on the platform are simulated and have no real-world monetary value. TRADEVERSE does not provide financial, investment, banking or brokerage services.
        </div>

        {/* Bottom Strip */}
        <div className="pt-4 border-t border-[#E4E9F2] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5B667A]">
          <div>© {year} TRADEVERSE. All rights reserved.</div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/terms-and-conditions"
              className="hover:text-[#111827] hover:underline"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/privacy-policy"
              className="hover:text-[#111827] hover:underline"
            >
              Privacy Policy
            </Link>
            <Link
              href="/financial-disclaimer"
              className="hover:text-[#111827] hover:underline"
            >
              Disclaimer
            </Link>
            <CookiePreferencesButton />
          </div>
        </div>
      </div>
    </footer>
  );
}
