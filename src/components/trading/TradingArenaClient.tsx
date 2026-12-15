"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  Minus,
  Play,
  RotateCcw,
  StepForward,
  Trash2,
  TrendingUp,
  Undo2,
  Activity,
} from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import {
  CandlestickChart,
  type ChartDrawing,
  type DrawingTool,
} from "@/components/trading/CandlestickChart";
import {
  computeBollingerBands,
  computeEMA,
  computeRSI,
  computeSMA,
  generatePracticeCandles,
  type Candle,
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
  trading_assets?:
    | { symbol: string; current_price: number }
    | { symbol: string; current_price: number }[]
    | null;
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
  const [showBB, setShowBB] = useState(false);
  const [activeTool, setActiveTool] = useState<DrawingTool>("cursor");
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [tradingMode, setTradingMode] = useState<
    "live_sim" | "historical_replay" | "guided_practice"
  >("live_sim");
  const [replayCursor, setReplayCursor] = useState<number>(80);

  // Live market tick state
  const [liveCandle, setLiveCandle] = useState<Candle | null>(null);

  // Order ticket state
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit" | "stop">(
    "market"
  );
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

  // Reset live candle when switching asset or timeframe
  useEffect(() => {
    if (fullCandles.length > 0) {
      setLiveCandle(fullCandles[fullCandles.length - 1]);
    } else {
      setLiveCandle(null);
    }
  }, [fullCandles]);

  // Real-time 1-second simulated market tick in Live Simulation mode
  useEffect(() => {
    if (tradingMode !== "live_sim" || fullCandles.length === 0) return;

    const timer = setInterval(() => {
      setLiveCandle((prev) => {
        const base = prev ?? fullCandles[fullCandles.length - 1];
        if (!base) return null;
        const stepSize = base.close * 0.00045;
        const delta = (Math.random() - 0.495) * stepSize;
        const nextClose = Math.max(1, Number((base.close + delta).toFixed(2)));
        return {
          time: base.time,
          open: base.open,
          high: Number(Math.max(base.high, nextClose).toFixed(2)),
          low: Number(Math.min(base.low, nextClose).toFixed(2)),
          close: nextClose,
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [tradingMode, fullCandles]);

  // Point-in-time slicing for Historical Replay
  const visibleCandles = useMemo(() => {
    if (tradingMode !== "historical_replay") return fullCandles;
    return fullCandles.slice(
      0,
      Math.max(25, Math.min(fullCandles.length, replayCursor))
    );
  }, [fullCandles, tradingMode, replayCursor]);

  const smaData = useMemo(() => computeSMA(visibleCandles, 20), [visibleCandles]);
  const emaData = useMemo(() => computeEMA(visibleCandles, 20), [visibleCandles]);
  const bbData = useMemo(
    () => computeBollingerBands(visibleCandles, 20, 2),
    [visibleCandles]
  );
  const rsiVal = useMemo(() => computeRSI(visibleCandles, 14), [visibleCandles]);

  const displayPrice =
    tradingMode === "live_sim" && liveCandle
      ? liveCandle.close
      : visibleCandles[visibleCandles.length - 1]?.close ??
        Number(activeAsset?.current_price ?? 0);

  const dailyOpen = Number(activeAsset?.daily_open_price ?? displayPrice);
  const dailyChangePct =
    dailyOpen > 0 ? ((displayPrice - dailyOpen) / dailyOpen) * 100 : 0;

  // Positions belonging to the currently viewed asset for chart entry/SL/TP lines
  const activeAssetPositions = useMemo(() => {
    if (!activeAsset) return [];
    return openPositions.filter((p) => p.asset_id === activeAsset.id);
  }, [openPositions, activeAsset]);

  // Real-time Total Open P/L across all open positions
  const totalOpenPnl = useMemo(() => {
    return openPositions.reduce((sum, pos) => {
      const assetInfo = Array.isArray(pos.trading_assets)
        ? pos.trading_assets[0]
        : pos.trading_assets;
      const isCurrentAsset = activeAsset && pos.asset_id === activeAsset.id;
      const curr = isCurrentAsset
        ? displayPrice
        : Number(assetInfo?.current_price ?? pos.entry_price);
      const pnl =
        pos.direction === "long"
          ? (curr - Number(pos.entry_price)) * Number(pos.quantity)
          : (Number(pos.entry_price) - curr) * Number(pos.quantity);
      return sum + pnl;
    }, 0);
  }, [openPositions, activeAsset, displayPrice]);

  const liveEquity = walletBalance + usedMargin + totalOpenPnl;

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
        `${side.toUpperCase()} ${activeAsset.symbol} executed for ${formatINR(amountInr)}. Entry line plotted on chart.`
      );
      router.refresh();
    } catch {
      setError("Network error while executing order.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClosePosition(pos: OpenPosition) {
    setError(null);
    setSuccess(null);
    setClosingId(pos.id);
    const isCurrentAsset = activeAsset && pos.asset_id === activeAsset.id;
    try {
      const res = await fetch("/api/trade/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position_id: pos.id,
          close_price: isCurrentAsset ? displayPrice : undefined,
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
    <div className="space-y-4">
      {/* Top Instrument & Live Account Strip */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <select
            aria-label="Select trading instrument"
            value={activeAsset.id}
            onChange={(e) => {
              setSelectedAssetId(e.target.value);
              setDrawings([]);
            }}
            className="px-3.5 py-2 rounded-xl border border-[#E4E9F2] bg-[#F5F7FB] text-sm font-bold text-[#111827]"
          >
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.symbol} — {a.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-extrabold font-mono tabular-nums text-[#111827]">
                  {formatINR(displayPrice)}
                </span>
                {tradingMode === "live_sim" ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#128F5A]/10 text-[#128F5A] text-[10px] font-bold">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#128F5A] animate-pulse" />
                    LIVE
                  </span>
                ) : null}
              </div>
              <div
                className={`text-xs font-semibold font-mono ${
                  dailyChangePct >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
                }`}
              >
                {formatPercent(dailyChangePct)} • Simulated Market Feed
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2]">
            <div className="text-[10px] text-[#5B667A] uppercase font-semibold">
              Available
            </div>
            <div className="font-mono font-bold text-[#111827]">
              {formatINR(walletBalance)}
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2]">
            <div className="text-[10px] text-[#5B667A] uppercase font-semibold">
              Live Open P/L
            </div>
            <div
              className={`font-mono font-bold ${
                totalOpenPnl >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
              }`}
            >
              {totalOpenPnl >= 0 ? "+" : ""}
              {formatINR(totalOpenPnl)}
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2]">
            <div className="text-[10px] text-[#5B667A] uppercase font-semibold">
              Live Equity
            </div>
            <div className="font-mono font-bold text-[#2B59E6]">
              {formatINR(liveEquity)}
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2]">
            <div className="text-[10px] text-[#5B667A] uppercase font-semibold">
              Closed P/L
            </div>
            <div
              className={`font-mono font-bold ${
                realizedPnl >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
              }`}
            >
              {formatINR(realizedPnl)}
            </div>
          </div>
        </div>
      </Card>

      {error ? (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-[#D63B3B]/10 border border-[#D63B3B]/30 text-xs text-[#D63B3B] font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {success ? (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-[#128F5A]/10 border border-[#128F5A]/30 text-xs text-[#128F5A] font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left/Center Chart Workspace */}
        <Card className="xl:col-span-8 overflow-hidden">
          {/* Top Aligned Toolbar: Timeframes + Indicators */}
          <div className="px-4 py-2.5 border-b border-[#E4E9F2] flex flex-wrap items-center justify-between gap-3 bg-white">
            <div className="flex items-center gap-1 bg-[#F5F7FB] p-1 rounded-xl border border-[#E4E9F2]">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    timeframe === tf
                      ? "bg-[#2B59E6] text-white shadow-2xs"
                      : "text-[#5B667A] hover:text-[#111827]"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setShowSMA((s) => !s)}
                className={`px-2.5 py-1 rounded-lg border font-semibold ${
                  showSMA
                    ? "border-[#2B59E6] bg-[#EEF3FE] text-[#2B59E6]"
                    : "border-[#E4E9F2] text-[#5B667A]"
                }`}
              >
                SMA(20)
              </button>
              <button
                type="button"
                onClick={() => setShowEMA((s) => !s)}
                className={`px-2.5 py-1 rounded-lg border font-semibold ${
                  showEMA
                    ? "border-[#C4912C] bg-[#C4912C]/15 text-[#9A6F18]"
                    : "border-[#E4E9F2] text-[#5B667A]"
                }`}
              >
                EMA(20)
              </button>
              <button
                type="button"
                onClick={() => setShowBB((s) => !s)}
                className={`px-2.5 py-1 rounded-lg border font-semibold ${
                  showBB
                    ? "border-[#8B5CF6] bg-[#8B5CF6]/10 text-[#6D28D9]"
                    : "border-[#E4E9F2] text-[#5B667A]"
                }`}
              >
                BB(20)
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-[#F5F7FB] border border-[#E4E9F2] font-mono font-semibold text-[#111827]">
                RSI: {rsiVal ?? "—"}
              </span>
            </div>
          </div>

          {/* Mode & Drawing Status Strip */}
          <div className="px-4 py-2 bg-[#F5F7FB] border-b border-[#E4E9F2] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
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
                  className={`px-2.5 py-1 rounded-lg font-semibold ${
                    tradingMode === m.id
                      ? "bg-white border border-[#E4E9F2] text-[#111827] shadow-2xs"
                      : "text-[#5B667A] hover:text-[#111827]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {tradingMode === "historical_replay" ? (
              <div className="flex items-center gap-2">
                <span className="text-[#5B667A] font-mono">
                  Candle {replayCursor}/{fullCandles.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setReplayCursor((c) => Math.min(fullCandles.length, c + 1))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2B59E6] text-white font-semibold"
                >
                  <StepForward className="h-3 w-3" /> Next
                </button>
                <button
                  type="button"
                  onClick={() => setReplayCursor(60)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#E4E9F2] bg-white text-[#111827]"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[11px] text-[#5B667A]">
                <Activity className="h-3.5 w-3.5 text-[#128F5A]" />
                <span>
                  {activeTool === "hline"
                    ? "Click chart to place Horizontal S/R Line"
                    : activeTool === "trendline"
                    ? "Click 2 points on chart to draw Trend Line"
                    : "Real-time simulated ticks • Entry/SL/TP shown on chart"}
                </span>
              </div>
            )}
          </div>

          {/* Aligned Drawing Tools Rail + Candlestick Canvas */}
          <div className="flex flex-col sm:flex-row">
            <div
              aria-label="Chart drawing tools"
              className="flex sm:flex-col items-center gap-1.5 p-2 bg-[#FAFBFE] border-b sm:border-b-0 sm:border-r border-[#E4E9F2] shrink-0"
            >
              <button
                type="button"
                title="Crosshair / Inspect"
                onClick={() => setActiveTool("cursor")}
                className={`p-2 rounded-xl border ${
                  activeTool === "cursor"
                    ? "bg-[#EEF3FE] border-[#2B59E6] text-[#2B59E6]"
                    : "border-transparent text-[#5B667A] hover:bg-[#EFF3F9]"
                }`}
              >
                <Crosshair className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Trend Line (Click 2 points)"
                onClick={() => setActiveTool("trendline")}
                className={`p-2 rounded-xl border ${
                  activeTool === "trendline"
                    ? "bg-[#EEF3FE] border-[#2B59E6] text-[#2B59E6]"
                    : "border-transparent text-[#5B667A] hover:bg-[#EFF3F9]"
                }`}
              >
                <TrendingUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Horizontal Support / Resistance Line"
                onClick={() => setActiveTool("hline")}
                className={`p-2 rounded-xl border ${
                  activeTool === "hline"
                    ? "bg-[#EEF3FE] border-[#2B59E6] text-[#2B59E6]"
                    : "border-transparent text-[#5B667A] hover:bg-[#EFF3F9]"
                }`}
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="h-px w-6 bg-[#E4E9F2] hidden sm:block my-1" />
              <button
                type="button"
                title="Undo last drawing"
                disabled={drawings.length === 0}
                onClick={() => setDrawings((d) => d.slice(0, -1))}
                className="p-2 rounded-xl text-[#5B667A] hover:bg-[#EFF3F9] disabled:opacity-35"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Clear all drawings"
                disabled={drawings.length === 0}
                onClick={() => setDrawings([])}
                className="p-2 rounded-xl text-[#D63B3B] hover:bg-[#D63B3B]/10 disabled:opacity-35"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-w-0 p-2 bg-white">
              <CandlestickChart
                candles={visibleCandles}
                liveCandle={tradingMode === "live_sim" ? liveCandle : null}
                smaData={smaData}
                emaData={emaData}
                bbUpper={bbData.upper}
                bbLower={bbData.lower}
                showSMA={showSMA}
                showEMA={showEMA}
                showBB={showBB}
                activeTool={activeTool}
                drawings={drawings}
                positions={activeAssetPositions}
                onAddDrawing={(d) => setDrawings((prev) => [...prev, d])}
              />
            </div>
          </div>
        </Card>

        {/* Right Order Ticket */}
        <Card className="xl:col-span-4">
          <CardHeader
            title="Order Execution"
            subtitle={`${activeAsset.symbol} • Min ${formatINR(activeAsset.min_order_inr)}`}
          />
          <form onSubmit={handlePlaceOrder} className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSide("buy")}
                className={`py-2.5 rounded-xl text-sm font-bold border ${
                  side === "buy"
                    ? "bg-[#128F5A] text-white border-[#128F5A] shadow-xs"
                    : "bg-[#F5F7FB] text-[#5B667A] border-[#E4E9F2]"
                }`}
              >
                Buy / Long
              </button>
              <button
                type="button"
                onClick={() => setSide("sell")}
                className={`py-2.5 rounded-xl text-sm font-bold border ${
                  side === "sell"
                    ? "bg-[#D63B3B] text-white border-[#D63B3B] shadow-xs"
                    : "bg-[#F5F7FB] text-[#5B667A] border-[#E4E9F2]"
                }`}
              >
                Sell / Short
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-xs font-semibold text-[#111827]"
                htmlFor="orderType"
              >
                Order Type
              </label>
              <select
                id="orderType"
                value={orderType}
                onChange={(e) =>
                  setOrderType(e.target.value as "market" | "limit" | "stop")
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[#E4E9F2] text-sm bg-white"
              >
                <option value="market">Market Order (Instant)</option>
                <option value="limit">Limit Order</option>
                <option value="stop">Stop Order</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  className="block text-xs font-semibold text-[#111827]"
                  htmlFor="amountInr"
                >
                  Margin Amount (INR)
                </label>
                <span className="text-[11px] font-mono text-[#5B667A]">
                  Avail: {formatINR(walletBalance)}
                </span>
              </div>
              <input
                id="amountInr"
                type="number"
                min={Number(activeAsset.min_order_inr)}
                step={100}
                value={amountInr}
                onChange={(e) => setAmountInr(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E9F2] font-mono text-sm font-semibold"
              />
              {walletBalance > 0 ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.1, 0.25, 0.5, 0.95].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setAmountInr(
                          Math.max(
                            Number(activeAsset.min_order_inr),
                            Math.floor(walletBalance * pct)
                          )
                        )
                      }
                      className="py-1 rounded-lg bg-[#F5F7FB] border border-[#E4E9F2] hover:border-[#2B59E6] text-[11px] font-semibold text-[#5B667A]"
                    >
                      {pct === 0.95 ? "Max" : `${pct * 100}%`}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  className="block text-xs font-semibold text-[#111827]"
                  htmlFor="sl"
                >
                  Stop Loss (₹)
                </label>
                <input
                  id="sl"
                  type="number"
                  step="0.01"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  className="block text-xs font-semibold text-[#111827]"
                  htmlFor="tp"
                >
                  Take Profit (₹)
                </label>
                <input
                  id="tp"
                  type="number"
                  step="0.01"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5B667A]">Execution Price</span>
                <span className="font-mono font-semibold">
                  {formatINR(displayPrice)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B667A]">Est. Execution Fee</span>
                <span className="font-mono font-semibold">
                  {formatINR(estimatedFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E4E9F2] pt-1.5">
                <span className="font-bold text-[#111827]">Total Required</span>
                <span className="font-mono font-bold text-[#111827]">
                  {formatINR(amountInr + estimatedFee)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 rounded-xl text-white text-sm font-bold shadow-xs disabled:opacity-60 ${
                side === "buy"
                  ? "bg-[#128F5A] hover:bg-[#0E7A4C]"
                  : "bg-[#D63B3B] hover:bg-[#B82F2F]"
              }`}
            >
              {submitting
                ? "Executing..."
                : `Confirm ${side === "buy" ? "BUY / LONG" : "SELL / SHORT"}`}
            </button>
          </form>
        </Card>
      </div>

      {/* Live Open Positions Table */}
      <Card>
        <CardHeader
          title="Open Positions (Real-Time P/L)"
          subtitle="Live unrealized profit & loss updates every second with market ticks"
        />
        {openPositions.length === 0 ? (
          <EmptyState
            title="No open positions"
            description="Place an order above to open a simulated position and see Entry, SL, and TP lines on the chart."
          />
        ) : (
          <div className="tv-table-wrap">
            <table>
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-[#5B667A]">
                  <th className="px-5 py-3">Asset</th>
                  <th className="px-5 py-3">Direction</th>
                  <th className="px-5 py-3 text-right">Margin</th>
                  <th className="px-5 py-3 text-right">Entry Price</th>
                  <th className="px-5 py-3 text-right">Live Price</th>
                  <th className="px-5 py-3 text-right">SL / TP</th>
                  <th className="px-5 py-3 text-right">Real-Time P/L</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F2] text-sm">
                {openPositions.map((pos) => {
                  const assetInfo = Array.isArray(pos.trading_assets)
                    ? pos.trading_assets[0]
                    : pos.trading_assets;
                  const isCurrentAsset =
                    activeAsset && pos.asset_id === activeAsset.id;
                  const curr = isCurrentAsset
                    ? displayPrice
                    : Number(assetInfo?.current_price ?? pos.entry_price);
                  const unrealized =
                    pos.direction === "long"
                      ? (curr - Number(pos.entry_price)) * Number(pos.quantity)
                      : (Number(pos.entry_price) - curr) * Number(pos.quantity);
                  const pnlPct =
                    Number(pos.margin_inr) > 0
                      ? (unrealized / Number(pos.margin_inr)) * 100
                      : 0;

                  return (
                    <tr key={pos.id} className="hover:bg-[#F5F7FB]">
                      <td className="px-5 py-3 font-semibold text-[#111827]">
                        {assetInfo?.symbol ?? "XAUINR"}
                        <div className="text-[11px] font-normal text-[#5B667A]">
                          {formatDateTimeIN(pos.opened_at)}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-bold uppercase ${
                            pos.direction === "long"
                              ? "bg-[#128F5A]/10 text-[#128F5A]"
                              : "bg-[#D63B3B]/10 text-[#D63B3B]"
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
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-semibold">
                        {formatINR(curr)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-[#5B667A]">
                        <div>{pos.stop_loss ? formatINR(pos.stop_loss) : "—"}</div>
                        <div>{pos.take_profit ? formatINR(pos.take_profit) : "—"}</div>
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-mono tabular-nums font-bold ${
                          unrealized >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
                        }`}
                      >
                        <div>
                          {unrealized >= 0 ? "+" : ""}
                          {formatINR(unrealized)}
                        </div>
                        <div className="text-[11px] font-semibold">
                          {formatPercent(pnlPct)}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={closingId === pos.id}
                          onClick={() => handleClosePosition(pos)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#111827] hover:bg-[#2B59E6] text-white text-xs font-semibold"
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
