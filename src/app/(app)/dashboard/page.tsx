import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Award,
  Building2,
  CandlestickChart,
  CreditCard,
  GraduationCap,
  Landmark,
  Newspaper,
  ShieldCheck,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { getServerDbClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import { formatDateIN, formatINR, formatINRCompact } from "@/lib/format";

export default async function DashboardPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = await getServerDbClient();

  const [
    openPositionsRes,
    recentTxRes,
    nextInstallmentsRes,
    missionsRes,
    postsRes,
    newsRes,
    achievementsRes,
    totalAchievementsRes,
  ] = await Promise.all([
    admin
      .from("trading_positions")
      .select("id, direction, margin_inr, entry_price, trading_assets(symbol, current_price)")
      .eq("user_id", snapshot.userId)
      .eq("status", "open")
      .limit(5),
    admin
      .from("ledger_transactions")
      .select("id, tx_type, amount, previous_balance, resulting_balance, description, created_at")
      .eq("user_id", snapshot.userId)
      .order("created_at", { ascending: false })
      .limit(5),
    admin
      .from("loan_installments")
      .select("id, installment_number, total_due, due_date, status")
      .eq("user_id", snapshot.userId)
      .eq("status", "pending")
      .order("due_date", { ascending: true })
      .limit(3),
    admin
      .from("missions")
      .select("id, title, mission_type, xp_reward, inr_reward")
      .eq("is_active", true)
      .limit(4),
    admin
      .from("posts")
      .select("id, category, content, created_at, profiles(username, display_name)")
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(3),
    admin
      .from("news_items")
      .select("id, news_type, title, published_at, is_fictional")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(3),
    admin
      .from("player_achievements")
      .select("id", { count: "exact", head: true })
      .eq("user_id", snapshot.userId),
    admin
      .from("achievements")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
  ]);

  const winRate =
    snapshot.trading.total_trades > 0
      ? Math.round(
          (snapshot.trading.winning_trades / snapshot.trading.total_trades) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Top Hero / Welcome */}
      <Card className="p-5 sm:p-6 border-l-4 border-l-[#2B59E6]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#EEF3FE] text-[#2B59E6] text-xs font-bold">
                Level {snapshot.progression.level} • {snapshot.progression.current_title}
              </span>
              <span className="text-xs font-semibold text-[#5B667A]">
                {snapshot.progression.total_xp} XP ({snapshot.progression.progress_percent}% to next level)
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111827]">
              Welcome back, {snapshot.profile.display_name}
            </h1>
            <div className="w-full max-w-sm bg-[#EFF3F9] h-2 rounded-full overflow-hidden mt-2">
              <div
                className="bg-[#2B59E6] h-full rounded-full transition-all duration-300"
                style={{ width: `${snapshot.progression.progress_percent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/academy"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] hover:border-[#2B59E6] text-xs font-bold text-[#111827]"
            >
              <GraduationCap className="h-4 w-4 text-[#2B59E6]" />
              Academy
            </Link>
            <Link
              href="/bank"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] hover:border-[#128F5A] text-xs font-bold text-[#111827]"
            >
              <Landmark className="h-4 w-4 text-[#128F5A]" />
              Tradeverse Bank
            </Link>
            <Link
              href="/trade"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2B59E6] hover:bg-[#1E47C7] text-white text-xs font-bold shadow-xs"
            >
              <CandlestickChart className="h-4 w-4" />
              Trading Arena
            </Link>
          </div>
        </div>
      </Card>

      {/* Financial Overview (Distinct Wallet vs Net Worth vs Debt) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B667A]">Wallet Available</span>
            <span className="h-7 w-7 rounded-lg bg-[#EEF3FE] text-[#2B59E6] flex items-center justify-center">
              <Wallet className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-[#111827]">
            {formatINR(snapshot.wallet.available_balance)}
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B667A]">Trading Margin</span>
            <span className="h-7 w-7 rounded-lg bg-[#EEF3FE] text-[#2B59E6] flex items-center justify-center">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-[#2B59E6]">
            {formatINR(snapshot.trading.used_margin)}
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B667A]">Outstanding Loan</span>
            <span className="h-7 w-7 rounded-lg bg-[#D63B3B]/10 text-[#D63B3B] flex items-center justify-center">
              <CreditCard className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-[#D63B3B]">
            {formatINR(snapshot.bank.outstanding_debt)}
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B667A]">Empire Value</span>
            <span className="h-7 w-7 rounded-lg bg-[#C4912C]/15 text-[#9A6F18] flex items-center justify-center">
              <Building2 className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-lg font-extrabold font-mono tabular-nums text-[#C4912C]">
            {formatINRCompact(snapshot.empire.total_empire_value)}
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B667A]">Verified Net Worth</span>
            <span className="h-7 w-7 rounded-lg bg-[#128F5A]/10 text-[#128F5A] flex items-center justify-center">
              <Landmark className="h-3.5 w-3.5" />
            </span>
          </div>
          <div
            className={`text-lg font-extrabold font-mono tabular-nums ${
              snapshot.netWorth >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
            }`}
          >
            {formatINR(snapshot.netWorth)}
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5B667A]">Credit Score</span>
            <span className="h-7 w-7 rounded-lg bg-[#EFF3F9] text-[#111827] flex items-center justify-center">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
          </div>
          <div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-[#111827]">
              {snapshot.bank.credit_score > 0
                ? `${snapshot.bank.credit_score} / 1000`
                : "Not Established"}
            </div>
            <div className="text-[11px] font-medium text-[#5B667A]">
              {snapshot.bank.credit_category}
            </div>
          </div>
        </Card>
      </div>

      {/* 10 Interconnected Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Trading Performance Overview */}
        <Card>
          <CardHeader
            title="Trading Performance"
            subtitle="Verified simulated trading statistics"
            action={
              <Link href="/portfolio" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                Analytics <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-5 grid grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-[#687386]">Total Trades</div>
              <div className="text-xl font-bold font-mono tabular-nums">
                {snapshot.trading.total_trades}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#687386]">Win Rate</div>
              <div className="text-xl font-bold font-mono tabular-nums">
                {winRate}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[#687386]">Net Realized P/L</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums ${
                  snapshot.trading.net_pnl >= 0
                    ? "text-[#159B62]"
                    : "text-[#DC4848]"
                }`}
              >
                {formatINR(snapshot.trading.net_pnl)}
              </div>
            </div>
          </div>
        </Card>

        {/* 2. Open Positions */}
        <Card>
          <CardHeader
            title="Open Positions"
            subtitle="Active simulated market exposure"
            action={
              <Link href="/trade" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                Trade <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4">
            {(openPositionsRes.data ?? []).length === 0 ? (
              <EmptyState
                title="No open positions"
                description="Head to the Trading Arena to place a simulated XAUINR trade."
              />
            ) : (
              <div className="space-y-2">
                {(openPositionsRes.data ?? []).map((p) => {
                  const asset = Array.isArray(p.trading_assets)
                    ? p.trading_assets[0]
                    : p.trading_assets;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]"
                    >
                      <div>
                        <span className="font-semibold text-sm text-[#172033]">
                          {asset?.symbol ?? "XAUINR"}
                        </span>
                        <span
                          className={`ml-2 text-[11px] font-semibold uppercase px-2 py-0.5 rounded-md ${
                            p.direction === "long"
                              ? "bg-[#159B62]/10 text-[#159B62]"
                              : "bg-[#DC4848]/10 text-[#DC4848]"
                          }`}
                        >
                          {p.direction}
                        </span>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums">
                        <div className="font-semibold">{formatINR(p.margin_inr)}</div>
                        <div className="text-[#687386]">
                          Entry {formatINR(p.entry_price)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* 3. Recent Transactions */}
        <Card>
          <CardHeader
            title="Recent Wallet Transactions"
            subtitle="Latest double-entry INR ledger entries"
            action={
              <Link href="/wallet" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                Full Ledger <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4">
            {(recentTxRes.data ?? []).length === 0 ? (
              <EmptyState
                title="No transactions yet"
                description="Complete Academy lessons and apply for your first Tradeverse Bank loan."
              />
            ) : (
              <div className="divide-y divide-[#E6EAF0]">
                {(recentTxRes.data ?? []).map((tx) => {
                  const isCredit =
                    Number(tx.resulting_balance) >= Number(tx.previous_balance);
                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#172033] truncate">
                          {tx.description}
                        </div>
                        <div className="text-[11px] text-[#687386]">
                          {formatDateIN(tx.created_at)}
                        </div>
                      </div>
                      <div
                        className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                          isCredit ? "text-[#159B62]" : "text-[#DC4848]"
                        }`}
                      >
                        {isCredit ? "+" : "-"}
                        {formatINR(tx.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* 4. Loan Repayment Summary */}
        <Card>
          <CardHeader
            title="Loan Repayment Summary"
            subtitle="Upcoming Tradeverse Bank instalments"
            action={
              <Link href="/bank" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                Bank <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4">
            {(nextInstallmentsRes.data ?? []).length === 0 ? (
              <EmptyState
                title="No pending instalments"
                description="You have no upcoming loan repayments due right now."
              />
            ) : (
              <div className="space-y-2">
                {(nextInstallmentsRes.data ?? []).map((inst) => (
                  <div
                    key={inst.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#172033]">
                        Instalment #{inst.installment_number}
                      </div>
                      <div className="text-[11px] text-[#687386]">
                        Due {formatDateIN(inst.due_date)}
                      </div>
                    </div>
                    <div className="text-xs font-bold font-mono tabular-nums text-[#DC4848]">
                      {formatINR(inst.total_due)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* 5. Current Missions */}
        <Card>
          <CardHeader
            title="Active Missions"
            subtitle="Earn XP and virtual INR rewards"
            action={
              <Link href="/missions" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                All Missions <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4 space-y-2">
            {(missionsRes.data ?? []).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]"
              >
                <div className="flex items-center gap-2.5">
                  <Target className="h-4 w-4 text-[#315FE8] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#172033]">{m.title}</div>
                    <div className="text-[11px] text-[#687386] capitalize">{m.mission_type}</div>
                  </div>
                </div>
                <div className="text-right text-[11px] font-semibold text-[#159B62]">
                  +{m.xp_reward} XP
                  {Number(m.inr_reward) > 0 ? ` • ${formatINR(m.inr_reward)}` : ""}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* 6. Empire & 10. Achievements & 9. Leaderboard */}
        <Card>
          <CardHeader
            title="Empire, Achievements & Rank"
            subtitle="Your progression across the Tradeverse world"
            action={
              <Link href="/empire" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                Empire <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-5 grid grid-cols-3 gap-4">
            <Link href="/empire" className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] hover:border-[#315FE8]/40">
              <Building2 className="h-4 w-4 text-[#C99B36] mb-1.5" />
              <div className="text-xs text-[#687386]">Properties & Biz</div>
              <div className="text-sm font-bold text-[#172033] mt-0.5">
                {snapshot.empire.properties_count} / {snapshot.empire.businesses_count}
              </div>
            </Link>
            <Link href={`/profile/${snapshot.profile.username}`} className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] hover:border-[#315FE8]/40">
              <Award className="h-4 w-4 text-[#315FE8] mb-1.5" />
              <div className="text-xs text-[#687386]">Achievements</div>
              <div className="text-sm font-bold text-[#172033] mt-0.5">
                {achievementsRes.count ?? 0} / {totalAchievementsRes.count ?? 12}
              </div>
            </Link>
            <Link href="/competitions" className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] hover:border-[#315FE8]/40">
              <Trophy className="h-4 w-4 text-[#159B62] mb-1.5" />
              <div className="text-xs text-[#687386]">Reputation</div>
              <div className="text-sm font-bold text-[#172033] mt-0.5">
                {snapshot.progression.reputation_score} pts
              </div>
            </Link>
          </div>
        </Card>

        {/* 7. Latest Community Posts */}
        <Card>
          <CardHeader
            title="Latest Community Posts"
            subtitle="From the Tradeverse Social Hub"
            action={
              <Link href="/social" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                Social Hub <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4">
            {(postsRes.data ?? []).length === 0 ? (
              <EmptyState
                title="Community feed is quiet"
                description="Be the first to share a market insight or trading journal reflection."
              />
            ) : (
              <div className="space-y-3">
                {(postsRes.data ?? []).map((post) => {
                  const prof = Array.isArray(post.profiles)
                    ? post.profiles[0]
                    : post.profiles;
                  return (
                    <div key={post.id} className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#172033]">
                        <Users className="h-3.5 w-3.5 text-[#315FE8]" />
                        <span>@{prof?.username ?? "trader"}</span>
                        <span className="text-[11px] font-normal text-[#687386]">
                          • {post.category.replaceAll("_", " ")}
                        </span>
                      </div>
                      <p className="text-xs text-[#687386] mt-1 line-clamp-2">
                        {post.content}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* 8. Latest News Board Updates */}
        <Card>
          <CardHeader
            title="News Board"
            subtitle="Platform announcements & simulated market events"
            action={
              <Link href="/social?tab=news" className="text-xs font-semibold text-[#315FE8] inline-flex items-center gap-1">
                All News <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-4 space-y-2.5">
            {(newsRes.data ?? []).map((n) => (
              <div key={n.id} className="p-3 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
                <div className="flex items-center gap-2">
                  <Newspaper className="h-3.5 w-3.5 text-[#315FE8] shrink-0" />
                  <span className="text-xs font-semibold text-[#172033]">{n.title}</span>
                </div>
                <div className="text-[11px] text-[#687386] mt-1">
                  {n.is_fictional ? "Simulated Game News" : "Sourced Market News"} •{" "}
                  {formatDateIN(n.published_at)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
