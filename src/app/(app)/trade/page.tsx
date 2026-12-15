import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { TradingArenaClient } from "@/components/trading/TradingArenaClient";
import { ContextDisclaimer } from "@/components/ui/StateViews";

export default async function TradePage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [assetsRes, openPositionsRes] = await Promise.all([
    admin
      .from("trading_assets")
      .select("*")
      .eq("is_active", true)
      .order("is_default", { ascending: false }),
    admin
      .from("trading_positions")
      .select("*, trading_assets(symbol, current_price)")
      .eq("user_id", snapshot.userId)
      .eq("status", "open")
      .order("opened_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Trading Arena</h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Practice INR-denominated trading with server-side execution, spread, fees, and risk controls.
        </p>
      </div>
      <ContextDisclaimer text="SIMULATION ONLY — No real trades or financial transactions are executed." />

      <TradingArenaClient
        assets={assetsRes.data ?? []}
        openPositions={openPositionsRes.data ?? []}
        walletBalance={snapshot.wallet.available_balance}
        usedMargin={snapshot.trading.used_margin}
        realizedPnl={snapshot.trading.realized_pnl}
      />
    </div>
  );
}
