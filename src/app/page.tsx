import Link from "next/link";
import {
  ArrowRight,
  Landmark,
  CandlestickChart,
  Building2,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
  Award,
  CheckCircle2,
} from "lucide-react";
import { APP_TAGLINE, SIMULATION_BADGE_TEXT } from "@/lib/constants";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#111827] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E4E9F2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#2B59E6] text-white flex items-center justify-center font-extrabold text-sm shadow-sm">
              TV
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-tight text-[#111827]">
                TRADEVERSE
              </span>
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EEF3FE] text-[#2B59E6] text-[11px] font-bold">
                INDIA • INR (₹)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-[#111827] hover:bg-[#EFF3F9]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-[#2B59E6] hover:bg-[#1E47C7] text-white text-sm font-semibold shadow-sm"
            >
              Start at ₹0.00
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-16">
        {/* Hero Split */}
        <section className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E4E9F2] shadow-2xs text-xs font-medium text-[#5B667A]">
              <ShieldCheck className="h-4 w-4 text-[#128F5A] shrink-0" />
              <span>{SIMULATION_BADGE_TEXT}</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#111827] leading-[1.1]">
              Start with <span className="text-[#2B59E6]">₹0.00</span>.
              <br />
              Master the markets.
              <br />
              Build your empire.
            </h1>

            <p className="text-base sm:text-lg text-[#5B667A] leading-relaxed max-w-2xl">
              <strong className="text-[#111827] font-semibold">{APP_TAGLINE}</strong>{" "}
              TRADEVERSE is an interconnected India-first financial simulation: learn price action in the Academy, qualify for Tradeverse Bank loans, trade XAUINR &amp; NIFTY50, repay debt to build a 0–1000 credit score, and own virtual businesses.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#2B59E6] hover:bg-[#1E47C7] text-white font-semibold text-sm shadow-sm"
              >
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-[#E4E9F2] hover:border-[#2B59E6]/40 text-[#111827] font-semibold text-sm shadow-2xs"
              >
                Sign in to Dashboard
              </Link>
            </div>
          </div>

          {/* Interactive-style Preview Card */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#E4E9F2] rounded-3xl p-6 shadow-[0_8px_30px_rgba(17,24,39,0.06)] space-y-5">
              <div className="flex items-center justify-between border-b border-[#E4E9F2] pb-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5B667A]">
                    Player Progression Path
                  </div>
                  <div className="text-base font-bold text-[#111827] mt-0.5">
                    Your Connected Financial World
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#128F5A]/10 text-[#128F5A] text-xs font-bold">
                  INR (₹)
                </span>
              </div>

              <div className="space-y-3">
                {[
                  {
                    step: "01",
                    title: "Start at ₹0.00 Wallet",
                    desc: "Zero free handouts. Every rupee is earned through skill.",
                    badge: "Level 1",
                    color: "bg-[#EFF3F9] text-[#111827]",
                  },
                  {
                    step: "02",
                    title: "Complete Academy & Quiz",
                    desc: "Pass candlesticks & 2% risk sizing assessments.",
                    badge: "+250 XP",
                    color: "bg-[#EEF3FE] text-[#2B59E6]",
                  },
                  {
                    step: "03",
                    title: "Unlock Tradeverse Bank Loan",
                    desc: "Disburse ₹10,000+ virtual capital & build credit.",
                    badge: "620+ Score",
                    color: "bg-[#128F5A]/10 text-[#128F5A]",
                  },
                  {
                    step: "04",
                    title: "Trade XAUINR & Scale Empire",
                    desc: "Compound profits into properties & businesses.",
                    badge: "Billionaires Board",
                    color: "bg-[#C4912C]/15 text-[#9A6F18]",
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-[#F5F7FB] border border-[#E4E9F2]"
                  >
                    <div className="flex items-start gap-3">
                      <span className="h-7 w-7 rounded-lg bg-white border border-[#E4E9F2] text-xs font-extrabold text-[#2B59E6] flex items-center justify-center shrink-0">
                        {item.step}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-[#111827]">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#5B667A] mt-0.5">
                          {item.desc}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${item.color}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Core Pillars */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#111827]">
                One Unified Financial Architecture
              </h2>
              <p className="text-sm text-[#5B667A] mt-1">
                Every trade, loan instalment, mission, and business shares the same double-entry INR ledger.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: GraduationCap,
                badgeBg: "bg-[#EEF3FE] text-[#2B59E6]",
                title: "Financial Academy",
                desc: "Practical lessons on candlestick structure, support/resistance, and 2% position sizing.",
              },
              {
                icon: Landmark,
                badgeBg: "bg-[#128F5A]/10 text-[#128F5A]",
                title: "Tradeverse Bank",
                desc: "Eligibility-checked virtual INR loans, transparent EMI schedules, and 0–1000 credit scoring.",
              },
              {
                icon: CandlestickChart,
                badgeBg: "bg-[#2B59E6]/10 text-[#2B59E6]",
                title: "Trading Arena",
                desc: "Interactive XAUINR & NIFTY50 charts with EMA/SMA/RSI, SL/TP, and historical replay.",
              },
              {
                icon: Building2,
                badgeBg: "bg-[#C4912C]/15 text-[#9A6F18]",
                title: "Empire & Social",
                desc: "Acquire Indian properties and businesses, climb the Billionaires Board, and join clubs.",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="bg-white border border-[#E4E9F2] rounded-2xl p-6 shadow-[0_1px_3px_rgba(17,24,39,0.03)] hover:shadow-[0_6px_20px_rgba(17,24,39,0.06)] transition-shadow space-y-3"
                >
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center ${f.badgeBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-base text-[#111827]">
                    {f.title}
                  </h3>
                  <p className="text-xs text-[#5B667A] leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Trust Strip */}
        <section className="bg-white border border-[#E4E9F2] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[#5B667A]">
            <span className="inline-flex items-center gap-1.5 text-[#111827]">
              <CheckCircle2 className="h-4 w-4 text-[#128F5A]" /> Double-Entry INR Ledger
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#111827]">
              <TrendingUp className="h-4 w-4 text-[#2B59E6]" /> Server-Validated Execution
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#111827]">
              <Award className="h-4 w-4 text-[#C4912C]" /> Verified Net Worth Leaderboards
            </span>
          </div>
          <Link
            href="/register"
            className="text-xs font-bold text-[#2B59E6] hover:underline inline-flex items-center gap-1"
          >
            Start your journey <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </main>
    </div>
  );
}
