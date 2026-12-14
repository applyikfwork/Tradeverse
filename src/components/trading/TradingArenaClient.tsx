"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Play, RotateCcw, StepForward } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import { CandlestickChart } from "@/components/trading/CandlestickChart";
import {
  computeEMA,
  computeRSI,
  computeSMA,
  generatePracticeCandles,
} from "@/lib/trading/candles";
import { formatDateTimeIN, formatINR, formatPercent } from "@/lib/format";

interface TradingAsset {
  id: string;
  symbol: string;
  name: string;
  asset_class: string;
  current_price: number;
  daily_open_price: number;
  spread_bps: number;
  fee_bps: number;
  min_order_inr: number;
}

interface OpenPosition {
  id: string;
  asset_id: string;
  direction: string;
  quantity: number;
  margin_inr: number;
  entry_price: number;
  stop_loss: number | null;
  take_profit: number | null;
  opened_at: string;
  trading_assets?: { symbol: string; current_price: number } | { symbol: string; current_price: number }[] | null;
}

const TIMEFRAMES = ["1m", "5m", "15m", "30m", "1h", "4h", "1d"] as const;

export function TradingArenaClient({
  assets,
  openPositions,
  walletBalance,
  usedMargin,
  realizedPnl,
}: {
  assets: TradingAsset[];
  openPositions: OpenPosition[];
  walletBalance: number;
  usedMargin: number;
  realizedPnl: number;
}) {
  const router = useRouter();
  const defaultAsset =
    assets.find((a) => a.symbol === "XAUINR") ?? assets[0] ?? null;

  const [selectedAssetId, setSelectedAssetId] = useState<string>(
    defaultAsset?.id ?? ""
  );
  const [timeframe, setTimeframe] = useState<string>("15m");
  const [showSMA, setShowSMA] = useState(true);
  const [showEMA, setShowEMA] = useState(false);
  const [tradingMode, setTradingMode] = useState<
    "live_sim" | "historical_replay" | "guided_practice"
  >("live_sim");
  const [replayCursor, setReplayCursor] = useState<number>(80);

  // Order ticket state
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit" | "stop">("market");
  const [amountInr, setAmountInr] = useState<number>(1000);
  const [stopLoss, setStopLoss] = useState<string>("");
  const [takeProfit, setTakeProfit] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeAsset =
    assets.find((a) => a.id === selectedAssetId) ?? defaultAsset;

  const fullCandles = useMemo(() => {
    if (!activeAsset) return [];
    return generatePracticeCandles(
      activeAsset.symbol,
      Number(activeAsset.current_price),
      timeframe,
      120
    );
  }, [activeAsset, timeframe]);

  // Point-in-time slicing for Historical Replay so future candles never leak
  const visibleCandles = useMemo(() => {
    if (tradingMode !== "historical_replay") return fullCandles;
    return fullCandles.slice(0, Math.max(25, Math.min(fullCandles.length, replayCursor)));
  }, [fullCandles, tradingMode, replayCursor]);

  const smaData = useMemo(() => computeSMA(visibleCandles, 20), [visibleCandles]);
  const emaData = useMemo(() => computeEMA(visibleCandles, 20), [visibleCandles]);
  const rsiVal = useMemo(() => computeRSI(visibleCandles, 14), [visibleCandles]);

  const displayPrice =
    visibleCandles[visibleCandles.length - 1]?.close ??
    Number(activeAsset?.current_price ?? 0);
  const dailyOpen = Number(activeAsset?.daily_open_price ?? displayPrice);
  const dailyChangePct =
    dailyOpen > 0 ? ((displayPrice - dailyOpen) / dailyOpen) * 100 : 0;

  const estimatedFee = activeAsset
    ? Math.round(amountInr * (Number(activeAsset.fee_bps) / 10000) * 100) / 100
    : 0;

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAsset) return;
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/trade/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: activeAsset.id,
          side,
          order_type: orderType,
          amount_inr: Number(amountInr),
          stop_loss: stopLoss ? Number(stopLoss) : null,
          take_profit: takeProfit ? Number(takeProfit) : null,
          trading_mode: tradingMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Order rejected");
        return;
      }
      setSuccess(
        `${side.toUpperCase()} ${activeAsset.symbol} order executed for ${formatINR(amountInr)}.`
      );
      router.refresh();
    } catch {
      setError("Network error while executing order.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClosePosition(posId: string) {
    setError(null);
    setSuccess(null);
    setClosingId(posId);
    try {
      const res = await fetch("/api/trade/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position_id: posId,
          close_price:
            tradingMode === "historical_replay" ? displayPrice : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to close position");
        return;
      }
      setSuccess(
        `Position closed. Realized P/L: ${formatINR(data.realized_pnl)}`
      );
      router.refresh();
    } catch {
      setError("Network error while closing position.");
    } finally {
      setClosingId(null);
    }
  }

  if (!activeAsset) {
    return (
      <EmptyState
        title="No trading assets configured"
        description="Run the Supabase seed migration to populate XAUINR and other INR instruments."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Instrument Bar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select trading instrument"
            value={activeAsset.id}
            onChange={(e) => setSelectedAssetId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-[#E6EAF0] bg-[#F7F9FC] text-sm font-bold text-[#172033]"
          >
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.symbol} — {a.name}
              </option>
            ))}
          </select>

          <div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#172033]">
              {formatINR(displayPrice)}
            </div>
            <div
              className={`text-xs font-semibold font-mono ${
                dailyChangePct >= 0 ? "text-[#159B62]" : "text-[#DC4848]"
              }`}
            >
              {formatPercent(dailyChangePct)} (Simulated Practice Feed)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
            <span className="text-[#687386]">Available: </span>
            <strong className="font-mono">{formatINR(walletBalance)}</strong>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
            <span className="text-[#687386]">Used Margin: </span>
            <strong className="font-mono text-[#315FE8]">{formatINR(usedMargin)}</strong>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
            <span className="text-[#687386]">Closed P/L: </span>
            <strong
              className={`font-mono ${
                realizedPnl >= 0 ? "text-[#159B62]" : "text-[#DC4848]"
              }`}
            >
              {formatINR(realizedPnl)}
            </strong>
          </div>
        </div>
      </Card>

      {error ? (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-[#DC4848]/10 border border-[#DC4848]/30 text-xs text-[#DC4848] font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {success ? (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-[#159B62]/10 border border-[#159B62]/30 text-xs text-[#159B62] font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Center Chart */}
        <Card className="lg:col-span-2 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E6EAF0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                    timeframe === tf
                      ? "bg-[#315FE8] text-white"
                      : "text-[#687386] hover:bg-[#F1F4F9]"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowSMA((s) => !s)}
                className={`px-2.5 py-1 rounded-lg border font-medium ${
                  showSMA
                    ? "border-[#315FE8] bg-[#315FE8]/10 text-[#315FE8]"
                    : "border-[#E6EAF0] text-[#687386]"
                }`}
              >
                SMA(20)
              </button>
              <button
                type="button"
                onClick={() => setShowEMA((s) => !s)}
                className={`px-2.5 py-1 rounded-lg border font-medium ${
                  showEMA
                    ? "border-[#C99B36] bg-[#C99B36]/10 text-[#9A741E]"
                    : "border-[#E6EAF0] text-[#687386]"
                }`}
              >
                EMA(20)
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-[#F7F9FC] border border-[#E6EAF0] font-mono">
                RSI(14): {rsiVal ?? "—"}
              </span>
            </div>
          </div>

          {/* Mode & Historical Replay Controls */}
          <div className="px-4 py-2 bg-[#F7F9FC] border-b border-[#E6EAF0] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#687386] font-medium">Mode:</span>
              {(
                [
                  { id: "live_sim", label: "Live Simulation" },
                  { id: "historical_replay", label: "Historical Replay" },
                  { id: "guided_practice", label: "Guided Practice" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTradingMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium ${
                    tradingMode === m.id
                      ? "bg-white border border-[#E6EAF0] text-[#172033] shadow-xs"
                      : "text-[#687386]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {tradingMode === "historical_replay" ? (
              <div className="flex items-center gap-2">
                <span className="text-[#687386]">
                  Candle {replayCursor}/{fullCandles.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setReplayCursor((c) => Math.min(fullCandles.length, c + 1))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#315FE8] text-white font-semibold"
                >
                  <StepForward className="h-3 w-3" /> Next Candle
                </button>
                <button
                  type="button"
                  onClick={() => setReplayCursor(60)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#E6EAF0] bg-white text-[#172033]"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#159B62] font-medium">
                <Play className="h-3 w-3" /> Point-in-time server validated
              </span>
            )}
          </div>

          <div className="p-2">
            <CandlestickChart
              candles={visibleCandles}
              smaData={smaData}
              emaData={emaData}
              showSMA={showSMA}
              showEMA={showEMA}
            />
          </div>
        </Card>

        {/* Order Ticket */}
        <Card>
          <CardHeader
            title="Place Simulated Order"
            subtitle={`${activeAsset.symbol} • Min ${formatINR(activeAsset.min_order_inr)}`}
          />
          <form onSubmit={handlePlaceOrder} className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSide("buy")}
                className={`py-2.5 rounded-xl text-sm font-bold border transition-colors ${
                  side === "buy"
                    ? "bg-[#159B62] text-white border-[#159B62]"
                    : "bg-[#F7F9FC] text-[#687386] border-[#E6EAF0]"
                }`}
              >
                Buy / Long
              </button>
              <button
                type="button"
                onClick={() => setSide("sell")}
                className={`py-2.5 rounded-xl text-sm font-bold border transition-colors ${
                  side === "sell"
                    ? "bg-[#DC4848] text-white border-[#DC4848]"
                    : "bg-[#F7F9FC] text-[#687386] border-[#E6EAF0]"
                }`}
              >
                Sell / Short
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#172033]" htmlFor="orderType">
                Order Type
              </label>
              <select
                id="orderType"
                value={orderType}
                onChange={(e) =>
                  setOrderType(e.target.value as "market" | "limit" | "stop")
                }
                className="w-full px-3 py-2 rounded-xl border border-[#E6EAF0] text-sm bg-white"
              >
                <option value="market">Market Order</option>
                <option value="limit">Limit Order</option>
                <option value="stop">Stop Order</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#172033]" htmlFor="amountInr">
                Order Margin (INR)
              </label>
              <input
                id="amountInr"
                type="number"
                min={Number(activeAsset.min_order_inr)}
                step={100}
                value={amountInr}
                onChange={(e) => setAmountInr(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#172033]" htmlFor="sl">
                  Stop Loss (₹)
                </label>
                <input
                  id="sl"
                  type="number"
                  step="0.01"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-xl border border-[#E6EAF0] font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#172033]" htmlFor="tp">
                  Take Profit (₹)
                </label>
                <input
                  id="tp"
                  type="number"
                  step="0.01"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-xl border border-[#E6EAF0] font-mono text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#687386]">Est. Execution Fee</span>
                <span className="font-mono font-semibold">{formatINR(estimatedFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#687386]">Total Margin + Fee</span>
                <span className="font-mono font-bold text-[#172033]">
                  {formatINR(amountInr + estimatedFee)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {submitting ? "Executing..." : `Confirm ${side.toUpperCase()} Order`}
            </button>
          </form>
        </Card>
      </div>

      {/* Open Positions Table */}
      <Card>
        <CardHeader
          title="Open Positions"
          subtitle="Close positions to realize P/L into your Central Wallet"
        />
        {openPositions.length === 0 ? (
          <EmptyState
            title="No open positions"
            description="Place an order above to open a simulated position."
          />
        ) : (
          <div className="tv-table-wrap">
            <table>
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-[#687386]">
                  <th className="px-5 py-3">Asset</th>
                  <th className="px-5 py-3">Direction</th>
                  <th className="px-5 py-3 text-right">Margin</th>
                  <th className="px-5 py-3 text-right">Entry Price</th>
                  <th className="px-5 py-3 text-right">Current Price</th>
                  <th className="px-5 py-3 text-right">Unrealized P/L</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAF0] text-sm">
                {openPositions.map((pos) => {
                  const asset = Array.isArray(pos.trading_assets)
                    ? pos.trading_assets[0]
                    : pos.trading_assets;
                  const curr = Number(asset?.current_price ?? pos.entry_price);
                  const unrealized =
                    pos.direction === "long"
                      ? (curr - Number(pos.entry_price)) * Number(pos.quantity)
                      : (Number(pos.entry_price) - curr) * Number(pos.quantity);
                  return (
                    <tr key={pos.id}>
                      <td className="px-5 py-3 font-semibold text-[#172033]">
                        {asset?.symbol ?? "XAUINR"}
                        <div className="text-[11px] font-normal text-[#687386]">
                          {formatDateTimeIN(pos.opened_at)}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-semibold uppercase ${
                            pos.direction === "long"
                              ? "bg-[#159B62]/10 text-[#159B62]"
                              : "bg-[#DC4848]/10 text-[#DC4848]"
                          }`}
                        >
                          {pos.direction}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">
                        {formatINR(pos.margin_inr)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">
                        {formatINR(pos.entry_price)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">
                        {formatINR(curr)}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-mono tabular-nums font-bold ${
                          unrealized >= 0 ? "text-[#159B62]" : "text-[#DC4848]"
                        }`}
                      >
                        {formatINR(unrealized)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={closingId === pos.id}
                          onClick={() => handleClosePosition(pos.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#172033] hover:bg-[#315FE8] text-white text-xs font-semibold transition-colors"
                        >
                          {closingId === pos.id ? "Closing..." : "Close"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
