"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Wallet,
  Landmark,
  CandlestickChart,
  LineChart,
  GraduationCap,
  Target,
  Building2,
  Briefcase,
  ShoppingBag,
  Users,
  Trophy,
  Bell,
  Brain,
  Shield,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  User,
} from "lucide-react";
import { cn, formatINR, formatDateIN } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { PlayerSnapshot } from "@/lib/services/player";
import { SimulationBanner } from "@/components/ui/StateViews";

const NAV_GROUPS = [
  {
    label: "Core",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/wallet", label: "Central Wallet", icon: Wallet },
      { href: "/bank", label: "Tradeverse Bank", icon: Landmark },
    ],
  },
  {
    label: "Markets",
    items: [
      { href: "/trade", label: "Trading Arena", icon: CandlestickChart },
      { href: "/portfolio", label: "Portfolio & Journal", icon: LineChart },
      { href: "/psychology", label: "Trading Psychology", icon: Brain },
    ],
  },
  {
    label: "Growth",
    items: [
      { href: "/academy", label: "Financial Academy", icon: GraduationCap },
      { href: "/missions", label: "Missions", icon: Target },
    ],
  },
  {
    label: "Empire",
    items: [
      { href: "/empire", label: "Empire & Properties", icon: Building2 },
      { href: "/businesses", label: "Businesses", icon: Briefcase },
      { href: "/marketplace", label: "Marketplace", icon: ShoppingBag },
    ],
  },
  {
    label: "Community",
    items: [
      { href: "/social", label: "Social Hub", icon: Users },
      { href: "/competitions", label: "Competitions", icon: Trophy },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
];

const MOBILE_BOTTOM_NAV = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/bank", label: "Bank", icon: Landmark },
  { href: "/trade", label: "Trade", icon: CandlestickChart },
  { href: "/empire", label: "Empire", icon: Building2 },
  { href: "/social", label: "Social", icon: Users },
];

export function AppShell({
  player,
  children,
}: {
  player: PlayerSnapshot;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] text-[#172033]">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col bg-white border-r border-[#E6EAF0] sticky top-0 h-screen transition-all duration-200 shrink-0",
          collapsed ? "w-[74px]" : "w-[252px]"
        )}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#E6EAF0]">
          {!collapsed ? (
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#315FE8] text-white flex items-center justify-center font-bold text-sm">
                TV
              </div>
              <div>
                <div className="text-sm font-extrabold tracking-tight text-[#172033]">
                  TRADEVERSE
                </div>
                <div className="text-[10px] font-medium text-[#687386]">
                  INDIA • INR (₹)
                </div>
              </div>
            </Link>
          ) : (
            <Link
              href="/dashboard"
              className="h-8 w-8 mx-auto rounded-xl bg-[#315FE8] text-white flex items-center justify-center font-bold text-sm"
            >
              TV
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-lg text-[#687386] hover:bg-[#F1F4F9] hover:text-[#172033]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed ? (
                <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#687386]">
                  {group.label}
                </div>
              ) : null}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(item.href + "/");
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-colors",
                          active
                            ? "bg-[#315FE8]/10 text-[#315FE8] font-semibold"
                            : "text-[#687386] hover:bg-[#F1F4F9] hover:text-[#172033]"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed ? (
                          <span className="truncate flex-1">{item.label}</span>
                        ) : null}
                        {!collapsed &&
                        item.href === "/notifications" &&
                        player.unreadNotifications > 0 ? (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#315FE8] text-white">
                            {player.unreadNotifications}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {player.adminRoles.length > 0 ? (
            <div>
              {!collapsed ? (
                <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#C99B36]">
                  Administration
                </div>
              ) : null}
              <Link
                href="/admin"
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-colors",
                  pathname.startsWith("/admin")
                    ? "bg-[#C99B36]/15 text-[#9A741E] font-semibold"
                    : "text-[#687386] hover:bg-[#F1F4F9] hover:text-[#172033]"
                )}
              >
                <Shield className="h-4 w-4 shrink-0 text-[#C99B36]" />
                {!collapsed ? <span>Admin Centre</span> : null}
              </Link>
            </div>
          ) : null}
        </nav>

        <div className="p-3 border-t border-[#E6EAF0] space-y-1">
          <Link
            href={`/profile/${player.profile.username}`}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F1F4F9]"
          >
            <div className="h-8 w-8 rounded-full bg-[#315FE8]/10 text-[#315FE8] flex items-center justify-center font-bold text-xs shrink-0">
              {player.profile.display_name.slice(0, 2).toUpperCase()}
            </div>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#172033] truncate">
                  {player.profile.display_name}
                </div>
                <div className="text-[11px] text-[#687386] truncate">
                  @{player.profile.username} • Lv {player.progression.level}
                </div>
              </div>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-xs font-medium text-[#687386] hover:bg-[#DC4848]/10 hover:text-[#DC4848]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>Sign out</span> : null}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-[#E6EAF0] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-[#E6EAF0] text-[#172033]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:block">
              <div className="text-xs text-[#687386]">
                {formatDateIN(new Date())} • India (INR)
              </div>
              <div className="text-sm font-semibold text-[#172033]">
                Welcome, {player.profile.display_name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/wallet"
              className="px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] hover:border-[#315FE8]/40 transition-colors text-right"
            >
              <div className="text-[10px] uppercase tracking-wider text-[#687386]">
                Wallet Balance
              </div>
              <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[#172033]">
                {formatINR(player.wallet.available_balance)}
              </div>
            </Link>

            <Link
              href="/notifications"
              aria-label="Notifications"
              className="relative p-2 rounded-xl border border-[#E6EAF0] bg-white hover:bg-[#F1F4F9]"
            >
              <Bell className="h-4 w-4 text-[#172033]" />
              {player.unreadNotifications > 0 ? (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#315FE8] text-white text-[10px] font-bold flex items-center justify-center">
                  {player.unreadNotifications}
                </span>
              ) : null}
            </Link>

            <Link
              href={`/profile/${player.profile.username}`}
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[#E6EAF0] hover:bg-[#F1F4F9]"
            >
              <User className="h-4 w-4 text-[#315FE8]" />
              <span className="text-xs font-semibold text-[#172033]">
                Lv {player.progression.level}
              </span>
            </Link>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#172033]/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#E6EAF0] z-10">
              <div className="h-16 px-4 flex items-center justify-between border-b border-[#E6EAF0]">
                <span className="font-extrabold text-[#172033]">
                  TRADEVERSE
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg text-[#687386]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {NAV_GROUPS.map((g) => (
                  <div key={g.label}>
                    <div className="px-2 mb-1 text-[11px] font-semibold uppercase text-[#687386]">
                      {g.label}
                    </div>
                    {g.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm text-[#172033] hover:bg-[#F1F4F9]"
                        >
                          <Icon className="h-4 w-4 text-[#687386]" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
                {player.adminRoles.length > 0 ? (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-semibold text-[#9A741E] bg-[#C99B36]/10"
                  >
                    <Shield className="h-4 w-4" />
                    <span>Admin Centre</span>
                  </Link>
                ) : null}
              </div>
              <div className="p-3 border-t border-[#E6EAF0]">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-[#DC4848] hover:bg-[#DC4848]/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          <SimulationBanner compact />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 h-16 bg-white border-t border-[#E6EAF0] flex items-center justify-around z-30"
      >
        {MOBILE_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium",
                active ? "text-[#315FE8]" : "text-[#687386]"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
