"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  Loader2,
} from "lucide-react";
import { cn, formatINR, formatINRCompact, formatDateIN } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { PlayerSnapshot } from "@/lib/services/player";
import { SimulationBanner } from "@/components/ui/StateViews";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";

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
  { href: "/missions", label: "Missions", icon: Target },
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
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  function handleNavClick(href: string) {
    if (href !== pathname) {
      setPendingHref(href);
    }
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] text-[#172033]">
      {/* Global Instant Navigation Progress Bar */}
      {pendingHref ? (
        <div className="fixed top-0 inset-x-0 h-[3px] z-50 bg-[#315FE8]/15 overflow-hidden">
          <div className="h-full w-1/3 bg-[#315FE8] tv-nav-progress rounded-full" />
        </div>
      ) : null}

      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col bg-white border-r border-[#E6EAF0] sticky top-0 h-screen transition-all duration-200 shrink-0",
          collapsed ? "w-[74px]" : "w-[256px]"
        )}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#E6EAF0]">
          {!collapsed ? (
            <Link
              href="/dashboard"
              prefetch={true}
              onClick={() => handleNavClick("/dashboard")}
              className="flex items-center gap-2.5"
            >
              <BrandLogo size={36} />
              <div>
                <div className="text-sm font-extrabold tracking-tight text-[#172033]">
                  TRADEVERSE
                </div>
                <div className="text-[10px] font-semibold text-[#687386]">
                  INDIA • INR (₹)
                </div>
              </div>
            </Link>
          ) : (
            <Link
              href="/dashboard"
              prefetch={true}
              onClick={() => handleNavClick("/dashboard")}
              className="mx-auto"
            >
              <BrandLogo size={36} />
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
                <div className="px-2.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#687386]">
                  {group.label}
                </div>
              ) : null}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(item.href + "/");
                  const isPending = pendingHref === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        prefetch={true}
                        onClick={() => handleNavClick(item.href)}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-medium active:scale-[0.98]",
                          active
                            ? "bg-[#315FE8]/10 text-[#315FE8] font-semibold"
                            : isPending
                            ? "bg-[#F1F4F9] text-[#315FE8] font-semibold"
                            : "text-[#687386] hover:bg-[#F1F4F9] hover:text-[#172033]"
                        )}
                      >
                        {isPending ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#315FE8]" />
                        ) : (
                          <Icon className="h-4 w-4 shrink-0" />
                        )}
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
                <div className="px-2.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C99B36]">
                  Administration
                </div>
              ) : null}
              <Link
                href="/admin"
                prefetch={true}
                onClick={() => handleNavClick("/admin")}
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 rounded-xl text-sm font-medium active:scale-[0.98]",
                  pathname.startsWith("/admin")
                    ? "bg-[#C99B36]/15 text-[#9A741E] font-semibold"
                    : "text-[#687386] hover:bg-[#F1F4F9] hover:text-[#172033]"
                )}
              >
                {pendingHref === "/admin" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#C99B36]" />
                ) : (
                  <Shield className="h-4 w-4 shrink-0 text-[#C99B36]" />
                )}
                {!collapsed ? <span>Admin Centre</span> : null}
              </Link>
            </div>
          ) : null}
        </nav>

        <div className="p-3 border-t border-[#E6EAF0] space-y-2">
          <Link
            href={`/profile/${player.profile.username}`}
            prefetch={true}
            onClick={() => handleNavClick(`/profile/${player.profile.username}`)}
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
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="h-16 bg-white/95 backdrop-blur-xs border-b border-[#E6EAF0] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-[#E6EAF0] text-[#172033] hover:bg-[#F1F4F9]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:block">
              <div className="text-[11px] text-[#687386] font-medium">
                {formatDateIN(new Date())} • India (INR)
              </div>
              <div className="text-sm font-bold text-[#172033]">
                {player.profile.display_name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:block px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#687386] font-semibold">
                Net Worth
              </div>
              <div
                className={cn(
                  "text-xs sm:text-sm font-bold font-mono tabular-nums",
                  player.netWorth >= 0 ? "text-[#159B62]" : "text-[#DC4848]"
                )}
              >
                {formatINRCompact(player.netWorth)}
              </div>
            </div>

            <Link
              href="/wallet"
              prefetch={true}
              onClick={() => handleNavClick("/wallet")}
              className="px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] hover:border-[#315FE8]/50 text-right"
            >
              <div className="text-[10px] uppercase tracking-wider text-[#687386] font-semibold">
                Wallet
              </div>
              <div className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[#172033]">
                {formatINR(player.wallet.available_balance)}
              </div>
            </Link>

            <Link
              href="/notifications"
              prefetch={true}
              onClick={() => handleNavClick("/notifications")}
              aria-label="Notifications"
              className="relative p-2.5 rounded-xl border border-[#E6EAF0] bg-white hover:bg-[#F1F4F9]"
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
              prefetch={true}
              onClick={() => handleNavClick(`/profile/${player.profile.username}`)}
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E6EAF0] hover:bg-[#F1F4F9]"
            >
              <User className="h-4 w-4 text-[#315FE8]" />
              <span className="text-xs font-bold text-[#172033]">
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
                <div className="flex items-center gap-2.5">
                  <BrandLogo size={32} />
                  <span className="font-extrabold text-[#172033]">
                    TRADEVERSE
                  </span>
                </div>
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
                    <div className="px-2 mb-1 text-[11px] font-bold uppercase text-[#687386]">
                      {g.label}
                    </div>
                    {g.items.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={true}
                          onClick={() => {
                            handleNavClick(item.href);
                            setMobileMenuOpen(false);
                          }}
                          className={cn(
                            "flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm font-medium",
                            active
                              ? "bg-[#315FE8]/10 text-[#315FE8] font-semibold"
                              : "text-[#172033] hover:bg-[#F1F4F9]"
                          )}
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
                    prefetch={true}
                    onClick={() => {
                      handleNavClick("/admin");
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm font-semibold text-[#9A741E] bg-[#C99B36]/10"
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
        <SiteFooter />
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 h-16 bg-white/95 backdrop-blur-xs border-t border-[#E6EAF0] flex items-center justify-around z-30"
      >
        {MOBILE_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          const isPending = pendingHref === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => handleNavClick(item.href)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold active:scale-95",
                active || isPending ? "text-[#315FE8]" : "text-[#687386]"
              )}
            >
              {isPending ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#315FE8]" />
              ) : (
                <Icon className="h-5 w-5" />
              )}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
