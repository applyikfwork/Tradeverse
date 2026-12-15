import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, ContextDisclaimer } from "@/components/ui/StateViews";
import { formatDateTimeIN, formatINR } from "@/lib/format";
import { JournalEditor } from "@/components/trading/JournalEditor";

export default async function PortfolioPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [analyticsRes, closedRes] = await Promise.all([
    admin
      .from("trading_analytics")
      .select("*")
      .eq("user_id", snapshot.userId)
      .single(),
    admin
      .from("trading_positions")
      .select("*, trading_assets(symbol), trading_journals(*)")
      .eq("user_id", snapshot.userId)
      .eq("status", "closed")
      .order("closed_at", { ascending: false })
      .limit(30),
  ]);

  const a = analyticsRes.data;
  const totalTrades = Number(a?.total_trades ?? 0);
  const winningTrades = Number(a?.winning_trades ?? 0);
  const losingTrades = Number(a?.losing_trades ?? 0);
  const grossProfit = Number(a?.gross_profit ?? 0);
  const grossLoss = Number(a?.gross_loss ?? 0);
  const netPnl = Number(a?.net_pnl ?? 0);
  const winRate = totalTrades > 0 ? ((winningTrades / totalTrades) * 100).toFixed(1) : "0.0";
  const profitFactor =
    grossLoss > 0 ? (grossProfit / grossLoss).toFixed(2) : grossProfit > 0 ? "∞" : "0.00";
  const avgWin = winningTrades > 0 ? grossProfit / winningTrades : 0;
  const avgLoss = losingTrades > 0 ? grossLoss / losingTrades : 0;

  const closedList = closedRes.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">
          Trading Portfolio & Journal
        </h1>
        <p className="text-sm text-[#687386] mt-0.5">
          All-time verified simulated performance statistics and trade-by-trade reflection journal.
        </p>
      </div>
      <ContextDisclaimer text="All performance figures are simulated and do not represent actual investment returns." />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Total Trades</div>
          <div className="text-xl font-bold font-mono mt-1">{totalTrades}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Win Rate</div>
          <div className="text-xl font-bold font-mono mt-1">{winRate}%</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Profit Factor</div>
          <div className="text-xl font-bold font-mono mt-1">{profitFactor}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Avg Win</div>
          <div className="text-lg font-bold font-mono text-[#159B62] mt-1">
            {formatINR(avgWin)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Avg Loss</div>
          <div className="text-lg font-bold font-mono text-[#DC4848] mt-1">
            {formatINR(avgLoss)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Net P/L</div>
          <div
            className={`text-lg font-bold font-mono mt-1 ${
              netPnl >= 0 ? "text-[#159B62]" : "text-[#DC4848]"
            }`}
          >
            {formatINR(netPnl)}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Completed Trades & Journal"
          subtitle="Record your entry reasoning, strategy, and lessons learned"
        />
        {closedList.length === 0 ? (
          <EmptyState
            title="No completed trades yet"
            description="Once you close a simulated position in the Trading Arena, it will appear here with an editable journal entry."
          />
        ) : (
          <div className="divide-y divide-[#E6EAF0]">
            {closedList.map((pos) => {
              const asset = Array.isArray(pos.trading_assets)
                ? pos.trading_assets[0]
                : pos.trading_assets;
              const journal = Array.isArray(pos.trading_journals)
                ? pos.trading_journals[0]
                : pos.trading_journals;
              const pnl = Number(pos.realized_pnl ?? 0);
              return (
                <div key={pos.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-sm text-[#172033]">
                        {asset?.symbol ?? "XAUINR"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase ${
                          pos.direction === "long"
                            ? "bg-[#159B62]/10 text-[#159B62]"
                            : "bg-[#DC4848]/10 text-[#DC4848]"
                        }`}
                      >
                        {pos.direction}
                      </span>
                      <span className="text-xs text-[#687386]">
                        {formatDateTimeIN(pos.closed_at)}
                      </span>
                    </div>
                    <div className="text-right font-mono text-sm">
                      <span className="text-xs text-[#687386] mr-3">
                        Entry {formatINR(pos.entry_price)} → Exit{" "}
                        {formatINR(pos.exit_price)}
                      </span>
                      <span
                        className={`font-bold ${
                          pnl >= 0 ? "text-[#159B62]" : "text-[#DC4848]"
                        }`}
                      >
                        {pnl >= 0 ? "+" : ""}
                        {formatINR(pnl)}
                      </span>
                    </div>
                  </div>
                  <JournalEditor
                    positionId={pos.id}
                    initialStrategy={journal?.strategy ?? ""}
                    initialEmotion={journal?.emotional_state ?? "calm"}
                    initialEntryReason={journal?.entry_reasoning ?? ""}
                    initialLessons={journal?.lessons_learned ?? ""}
                  />
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
