import Link from "next/link";
import { ArrowRight, Landmark, CandlestickChart, Building2, GraduationCap, ShieldCheck } from "lucide-react";
import { APP_TAGLINE, SIMULATION_BADGE_TEXT } from "@/lib/constants";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#172033] flex flex-col">
      <header className="bg-white border-b border-[#E6EAF0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#315FE8] text-white flex items-center justify-center font-extrabold text-sm">
              TV
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight">TRADEVERSE</span>
              <span className="ml-2 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F1F4F9] text-[#687386]">
                INDIA • INR
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-semibold text-[#172033] hover:text-[#315FE8]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] text-white text-sm font-semibold transition-colors"
            >
              Start at ₹0
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-16">
        <section className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E6EAF0] text-xs font-medium text-[#687386]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#159B62]" />
            <span>{SIMULATION_BADGE_TEXT}</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#172033] leading-[1.12]">
            Start with <span className="text-[#315FE8]">₹0.00</span>. Learn the markets. Earn your capital.
          </h1>
          <p className="text-lg text-[#687386] leading-relaxed">
            {APP_TAGLINE} TRADEVERSE is India&apos;s interconnected financial life simulation: master trading concepts in the Academy, qualify for Tradeverse Bank virtual loans, trade INR-denominated markets like Gold (XAUINR), repay debt to build credit, and scale a virtual business empire.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] text-white font-semibold text-sm transition-colors"
            >
              Create Free Account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-[#E6EAF0] hover:border-[#315FE8]/40 text-[#172033] font-semibold text-sm transition-colors"
            >
              Sign in to Dashboard
            </Link>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: GraduationCap,
              title: "Financial Academy",
              desc: "Learn candlesticks, support/resistance, and 2% risk sizing before risking virtual capital.",
            },
            {
              icon: Landmark,
              title: "Tradeverse Bank",
              desc: "Pass eligibility assessments to unlock virtual INR loans, repay instalments, and build a 0–1000 credit score.",
            },
            {
              icon: CandlestickChart,
              title: "Trading Arena",
              desc: "Practice on XAUINR, NIFTY50, and USDINR with server-validated execution, SL/TP, and trading journals.",
            },
            {
              icon: Building2,
              title: "Empire & Social",
              desc: "Acquire Indian properties and virtual businesses, climb the Billionaires Board, and join trading clubs.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white border border-[#E6EAF0] rounded-2xl p-5 space-y-2.5"
              >
                <div className="h-9 w-9 rounded-xl bg-[#315FE8]/10 text-[#315FE8] flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-semibold text-[#172033]">{f.title}</h2>
                <p className="text-xs text-[#687386] leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
