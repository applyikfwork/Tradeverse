import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { getServerDbClient } from "@/lib/supabase/admin";
import { getVerifiedMarketData } from "@/lib/market-data/adapter";
import { TradingTerminalClient } from "@/components/trading/TradingTerminalClient";

export default async function TradePage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const db = await getServerDbClient();

  const [
    assetsRes,
    openPositionsRes,
    closedPositionsRes,
    ordersRes,
    ledgerRes,
    prefsRes,
    drawingsRes,
    indicatorsRes,
  ] = await Promise.all([
    db
      .from("trading_assets")
      .select("*")
      .eq("is_active", true)
      .order("is_default", { ascending: false }),
    db
      .from("trading_positions")
      .select("*, trading_assets(symbol, current_price)")
      .eq("user_id", snapshot.userId)
      .eq("status", "open")
      .order("opened_at", { ascending: false }),
    db
      .from("trading_positions")
      .select("*, trading_assets(symbol)")
      .eq("user_id", snapshot.userId)
      .eq("status", "closed")
      .order("closed_at", { ascending: false })
      .limit(40),
    db
      .from("trading_orders")
      .select("*, trading_assets(symbol)")
      .eq("user_id", snapshot.userId)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("ledger_transactions")
      .select("id, tx_type, amount, previous_balance, resulting_balance, description, created_at")
      .eq("user_id", snapshot.userId)
      .order("created_at", { ascending: false })
      .limit(40),
    db
      .from("user_chart_preferences")
      .select("*")
      .eq("user_id", snapshot.userId)
      .maybeSingle(),
    db
      .from("user_chart_drawings")
      .select("*")
      .eq("user_id", snapshot.userId),
    db
      .from("user_indicator_layouts")
      .select("indicators")
      .eq("user_id", snapshot.userId)
      .maybeSingle(),
  ]);

  const assets = assetsRes.data ?? [];
  const defaultAsset =
    assets.find((a) => a.id === prefsRes.data?.preferred_asset_id) ??
    assets.find((a) => a.symbol === "XAUINR") ??
    assets[0];

  const initialMarketData = defaultAsset
    ? await getVerifiedMarketData(
        defaultAsset.id,
        prefsRes.data?.preferred_timeframe ?? "15m"
      )
    : null;

  return (
    <TradingTerminalClient
      assets={assets}
      initialMarketData={initialMarketData}
      openPositions={openPositionsRes.data ?? []}
      closedPositions={closedPositionsRes.data ?? []}
      orders={ordersRes.data ?? []}
      accountLedger={ledgerRes.data ?? []}
      walletBalance={snapshot.wallet.available_balance}
      usedMargin={snapshot.trading.used_margin}
      realizedPnl={snapshot.trading.realized_pnl}
      initialPreferences={prefsRes.data ?? null}
      initialDrawings={drawingsRes.data ?? []}
      initialIndicators={indicatorsRes.data?.indicators ?? null}
    />
  );
}
