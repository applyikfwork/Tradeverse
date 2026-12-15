"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eraser,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Redo2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Trash2,
  TrendingUp,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import {
  TerminalChart,
  type ChartDrawingObject,
  type DrawingToolType,
  type TerminalChartHandle,
} from "@/components/trading/TerminalChart";
import type {
  MarketDataResult,
  NormalizedCandle,
} from "@/lib/market-data/adapter";
import {
  DEFAULT_INDICATORS,
  INDICATOR_CATALOG,
  type ChartType,
  type IndicatorConfig,
} from "@/lib/trading/indicators";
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
  conversion_methodology?: string | null;
}

interface PositionRow {
  id: string;
  asset_id: string;
  direction: string;
  quantity: number;
  margin_inr: number;
  entry_price: number;
  exit_price?: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  realized_pnl?: number | null;
  fee_paid: number;
  status: string;
  opened_at: string;
  closed_at?: string | null;
  trading_assets?:
    | { symbol: string; current_price: number }
    | { symbol: string; current_price: number }[]
    | null;
}

interface OrderRow {
  id: string;
  asset_id: string;
  side: string;
  order_type: string;
  amount_inr: number;
  requested_price: number | null;
  executed_price: number | null;
  trigger_price?: number | null;
  fee_inr: number;
  status: string;
  created_at: string;
  trading_assets?: { symbol: string } | { symbol: string }[] | null;
}

interface LedgerRow {
  id: string;
  tx_type: string;
  amount: number;
  previous_balance: number;
  resulting_balance: number;
  description: string;
  created_at: string;
}

const TIMEFRAMES = [
  "1m",
  "3m",
  "5m",
  "15m",
  "30m",
  "1h",
  "2h",
  "4h",
  "1d",
  "1w",
  "1M",
] as const;

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: "candlestick", label: "Candles" },
  { id: "hollow", label: "Hollow" },
  { id: "bar", label: "OHLC Bar" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "heikin_ashi", label: "Heikin-Ashi" },
];

const DRAWING_TOOLS: {
  id: DrawingToolType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "cursor", label: "Crosshair", icon: Crosshair },
  { id: "trendline", label: "Trendline", icon: TrendingUp },
  { id: "hline", label: "Horizontal Line", icon: Minus },
  { id: "vline", label: "Vertical Line (mark)", icon: SlidersHorizontal },
  { id: "ray", label: "Ray", icon: TrendingUp },
  { id: "extended_line", label: "Extended Line", icon: Minus },
  { id: "parallel_channel", label: "Parallel Channel", icon: SlidersHorizontal },
  { id: "rectangle", label: "Rectangle", icon: Square },
  { id: "price_range", label: "Price Range", icon: Square },
  { id: "fib_retracement", label: "Fib Retracement", icon: SlidersHorizontal },
  { id: "fib_extension", label: "Fib Extension", icon: SlidersHorizontal },
  { id: "long_position", label: "Long Position Tool", icon: TrendingUp },
  { id: "short_position", label: "Short Position Tool", icon: TrendingUp },
  { id: "text_note", label: "Text Annotation", icon: Type },
  { id: "price_alert", label: "Price Alert Line", icon: BellRing },
  { id: "eraser", label: "Eraser (Click drawing)", icon: Eraser },
];

const DRAWING_COLORS = ["#2B59E6", "#128F5A", "#D63B3B", "#C4912C", "#7C3AED"];

export function TradingTerminalClient({
  assets,
  initialMarketData,
  openPositions,
  closedPositions,
  orders,
  accountLedger,
  walletBalance,
  usedMargin,
  realizedPnl,
  initialPreferences,
  initialDrawings,
  initialIndicators,
}: {
  assets: TradingAsset[];
  initialMarketData: MarketDataResult | null;
  openPositions: PositionRow[];
  closedPositions: PositionRow[];
  orders: OrderRow[];
  accountLedger: LedgerRow[];
  walletBalance: number;
  usedMargin: number;
  realizedPnl: number;
  initialPreferences: {
    preferred_asset_id?: string | null;
    preferred_timeframe?: string;
    chart_type?: ChartType;
    show_volume?: boolean;
  } | null;
  initialDrawings: {
    id: string;
    asset_id: string;
    drawing_type: string;
    points: { time: number; price: number }[];
    style: { color: string; lineWidth: number };
    label?: string;
  }[];
  initialIndicators: IndicatorConfig[] | null;
}) {
  const router = useRouter();
  const chartRef = useRef<TerminalChartHandle>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const defaultAsset =
    assets.find((a) => a.id === initialPreferences?.preferred_asset_id) ??
    assets.find((a) => a.symbol === "XAUINR") ??
    assets[0] ??
    null;

  const [selectedAssetId, setSelectedAssetId] = useState<string>(
    defaultAsset?.id ?? ""
  );
  const [timeframe, setTimeframe] = useState<string>(
    initialPreferences?.preferred_timeframe || "15m"
  );
  const [chartType, setChartType] = useState<ChartType>(
    initialPreferences?.chart_type || "candlestick"
  );
  const [showVolume, setShowVolume] = useState<boolean>(
    initialPreferences?.show_volume ?? true
  );
  const [marketData, setMarketData] = useState<MarketDataResult | null>(
    initialMarketData
  );
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [hoveredCandle, setHoveredCandle] = useState<NormalizedCandle | null>(
    null
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileOrderOpen, setMobileOrderOpen] = useState(true);

  // Indicators
  const [indicators, setIndicators] = useState<IndicatorConfig[]>(
    initialIndicators && initialIndicators.length > 0
      ? initialIndicators
      : DEFAULT_INDICATORS
  );
  const [indicatorModalOpen, setIndicatorModalOpen] = useState(false);
  const [indicatorSearch, setIndicatorSearch] = useState("");

  // Private Drawings + Undo/Redo
  const [activeTool, setActiveTool] = useState<DrawingToolType>("cursor");
  const [drawingColor, setDrawingColor] = useState("#2B59E6");
  const [drawingWidth, setDrawingWidth] = useState(2);
  const [allDrawings, setAllDrawings] = useState<
    Record<string, ChartDrawingObject[]>
  >(() => {
    const grouped: Record<string, ChartDrawingObject[]> = {};
    for (const d of initialDrawings) {
      if (!grouped[d.asset_id]) grouped[d.asset_id] = [];
      grouped[d.asset_id].push({
        id: d.id,
        drawing_type: d.drawing_type as DrawingToolType,
        points: d.points,
        style: d.style ?? { color: "#2B59E6", lineWidth: 2 },
        label: d.label,
      });
    }
    return grouped;
  });
  const [redoStack, setRedoStack] = useState<ChartDrawingObject[]>([]);

  // Order Execution State
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit" | "stop">(
    "market"
  );
  const [amountInr, setAmountInr] = useState<number>(1000);
  const [requestedPrice, setRequestedPrice] = useState<string>("");
  const [stopLoss, setStopLoss] = useState<string>("");
  const [takeProfit, setTakeProfit] = useState<string>("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [editingPos, setEditingPos] = useState<PositionRow | null>(null);
  const [editSl, setEditSl] = useState("");
  const [editTp, setEditTp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Bottom Workspace Tabs & Filters
  const [bottomTab, setBottomTab] = useState<
    "positions" | "open_orders" | "order_history" | "trade_history" | "account_history"
  >("positions");
  const [filterSide, setFilterSide] = useState<"all" | "buy" | "sell">("all");
  const [filterPnl, setFilterPnl] = useState<"all" | "profit" | "loss">("all");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  const activeAsset =
    assets.find((a) => a.id === selectedAssetId) ?? defaultAsset;

  const currentDrawings = useMemo(
    () => (activeAsset ? allDrawings[activeAsset.id] ?? [] : []),
    [allDrawings, activeAsset]
  );

  const fetchMarketFeed = useCallback(
    async (assetId: string, tf: string) => {
      setLoadingFeed(true);
      try {
        const res = await fetch(
          `/api/market-data?assetId=${encodeURIComponent(
            assetId
          )}&timeframe=${encodeURIComponent(tf)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = (await res.json()) as MarketDataResult;
          setMarketData(data);
        }
      } catch {
        // Keep last state
      } finally {
        setLoadingFeed(false);
      }
    },
    []
  );

  // Poll verified market data every 15s (respecting provider rate limits)
  useEffect(() => {
    if (!activeAsset) return;
    void fetchMarketFeed(activeAsset.id, timeframe);
    const interval = setInterval(() => {
      void fetchMarketFeed(activeAsset.id, timeframe);
    }, 15000);
    return () => clearInterval(interval);
  }, [activeAsset, timeframe, fetchMarketFeed]);

  // Persist user preferences when changed
  const savePreferences = useCallback(
    (nextAssetId: string, nextTf: string, nextChartType: ChartType, nextVol: boolean) => {
      void fetch("/api/trade/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "preferences",
          preferred_asset_id: nextAssetId,
          preferred_timeframe: nextTf,
          chart_type: nextChartType,
          show_volume: nextVol,
        }),
      });
    },
    []
  );

  const saveDrawings = useCallback(
    (assetId: string, list: ChartDrawingObject[]) => {
      void fetch("/api/trade/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "drawings",
          asset_id: assetId,
          drawings: list,
        }),
      });
    },
    []
  );

  const saveIndicators = useCallback((list: IndicatorConfig[]) => {
    void fetch("/api/trade/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "indicators",
        indicators: list,
      }),
    });
  }, []);

  function handleAddDrawing(d: ChartDrawingObject) {
    if (!activeAsset) return;
    const next = [...currentDrawings, d];
    setAllDrawings((prev) => ({ ...prev, [activeAsset.id]: next }));
    setRedoStack([]);
    saveDrawings(activeAsset.id, next);
  }

  function handleDeleteDrawing(id: string) {
    if (!activeAsset) return;
    const next = currentDrawings.filter((d) => d.id !== id);
    setAllDrawings((prev) => ({ ...prev, [activeAsset.id]: next }));
    saveDrawings(activeAsset.id, next);
  }

  function handleUndoDrawing() {
    if (!activeAsset || currentDrawings.length === 0) return;
    const removed = currentDrawings[currentDrawings.length - 1];
    const next = currentDrawings.slice(0, -1);
    setAllDrawings((prev) => ({ ...prev, [activeAsset.id]: next }));
    setRedoStack((r) => [...r, removed]);
    saveDrawings(activeAsset.id, next);
  }

  function handleRedoDrawing() {
    if (!activeAsset || redoStack.length === 0) return;
    const restored = redoStack[redoStack.length - 1];
    const next = [...currentDrawings, restored];
    setAllDrawings((prev) => ({ ...prev, [activeAsset.id]: next }));
    setRedoStack((r) => r.slice(0, -1));
    saveDrawings(activeAsset.id, next);
  }

  function handleClearDrawings() {
    if (!activeAsset || currentDrawings.length === 0) return;
    if (!window.confirm("Clear all private drawings on this instrument?")) return;
    setAllDrawings((prev) => ({ ...prev, [activeAsset.id]: [] }));
    setRedoStack([]);
    saveDrawings(activeAsset.id, []);
  }

  const currentPrice = marketData?.currentPrice ?? null;
  const dailyOpen = marketData?.dailyOpen ?? currentPrice;
  const dailyChangePct =
    currentPrice != null && dailyOpen != null && dailyOpen > 0
      ? ((currentPrice - dailyOpen) / dailyOpen) * 100
      : 0;

  const isUnavailable =
    !marketData ||
    marketData.feedStatus === "unavailable" ||
    currentPrice == null;

  const candles = marketData?.candles ?? [];
  const latestCandle =
    hoveredCandle ?? candles[candles.length - 1] ?? null;

  const activeAssetPositions = useMemo(
    () =>
      activeAsset
        ? openPositions.filter((p) => p.asset_id === activeAsset.id)
        : [],
    [openPositions, activeAsset]
  );

  // Unrealized P/L using verified prices
  const totalOpenPnl = useMemo(() => {
    return openPositions.reduce((sum, pos) => {
      const assetInfo = Array.isArray(pos.trading_assets)
        ? pos.trading_assets[0]
        : pos.trading_assets;
      const isCurr = activeAsset && pos.asset_id === activeAsset.id;
      const price =
        isCurr && currentPrice != null
          ? currentPrice
          : Number(assetInfo?.current_price ?? pos.entry_price);
      const pnl =
        pos.direction === "long"
          ? (price - Number(pos.entry_price)) * Number(pos.quantity)
          : (Number(pos.entry_price) - price) * Number(pos.quantity);
      return sum + pnl;
    }, 0);
  }, [openPositions, activeAsset, currentPrice]);

  const liveEquity = walletBalance + usedMargin + totalOpenPnl;

  // Order risk & cost calculations
  const refOrderPrice =
    orderType === "market"
      ? currentPrice ?? 0
      : Number(requestedPrice || currentPrice || 0);
  const estQuantity = refOrderPrice > 0 ? amountInr / refOrderPrice : 0;
  const estFee = activeAsset
    ? Number((amountInr * (Number(activeAsset.fee_bps) / 10000)).toFixed(2))
    : 0;
  const estSpread = activeAsset
    ? Number((amountInr * (Number(activeAsset.spread_bps) / 20000)).toFixed(2))
    : 0;

  const slNum = stopLoss ? Number(stopLoss) : null;
  const tpNum = takeProfit ? Number(takeProfit) : null;
  const estLossAtSl =
    slNum && refOrderPrice > 0 && estQuantity > 0
      ? Math.abs(refOrderPrice - slNum) * estQuantity
      : null;
  const estGainAtTp =
    tpNum && refOrderPrice > 0 && estQuantity > 0
      ? Math.abs(tpNum - refOrderPrice) * estQuantity
      : null;
  const rrRatio =
    estLossAtSl && estLossAtSl > 0 && estGainAtTp
      ? (estGainAtTp / estLossAtSl).toFixed(2)
      : null;

  async function submitConfirmedOrder() {
    if (!activeAsset) return;
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const idemKey = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch("/api/trade/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: activeAsset.id,
          side,
          order_type: orderType,
          amount_inr: Number(amountInr),
          requested_price:
            orderType !== "market" && requestedPrice
              ? Number(requestedPrice)
              : null,
          stop_loss: slNum,
          take_profit: tpNum,
          trading_mode: "live_sim",
          idempotency_key: idemKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Order rejected");
        return;
      }
      setConfirmOpen(false);
      setSuccess(
        data.status === "pending"
          ? `Pending ${orderType.toUpperCase()} order placed at ${formatINR(
              requestedPrice
            )}.`
          : `${side.toUpperCase()} ${activeAsset.symbol} filled at ${formatINR(
              data.executed_price ?? currentPrice
            )}.`
      );
      router.refresh();
    } catch {
      setError("Network error while submitting order.");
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
        body: JSON.stringify({ position_id: posId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to close position");
        return;
      }
      setSuccess(
        `Position closed at verified price ${formatINR(
          data.exit_price
        )}. Realized P/L: ${formatINR(data.realized_pnl)}`
      );
      router.refresh();
    } finally {
      setClosingId(null);
    }
  }

  async function handleCancelOrder(orderId: string) {
    setError(null);
    setSuccess(null);
    setCancellingId(orderId);
    try {
      const res = await fetch("/api/trade/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to cancel order");
        return;
      }
      setSuccess("Pending order cancelled and reserved margin refunded.");
      router.refresh();
    } finally {
      setCancellingId(null);
    }
  }

  async function handleSaveSlTp(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPos) return;
    setError(null);
    const res = await fetch("/api/trade/position", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        position_id: editingPos.id,
        stop_loss: editSl ? Number(editSl) : null,
        take_profit: editTp ? Number(editTp) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to update SL/TP");
      return;
    }
    setEditingPos(null);
    setSuccess("Stop Loss & Take Profit updated.");
    router.refresh();
  }

  function toggleFullscreen() {
    if (!workspaceRef.current) return;
    if (!document.fullscreenElement) {
      void workspaceRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      void document.exitFullscreen();
      setIsFullscreen(false);
    }
  }

  const pendingOrders = orders.filter((o) => o.status === "pending");
  const filteredOrders = orders.filter(
    (o) => filterSide === "all" || o.side === filterSide
  );
  const filteredTrades = closedPositions.filter((t) => {
    const sideOk =
      filterSide === "all" ||
      (filterSide === "buy" ? t.direction === "long" : t.direction === "short");
    const pnl = Number(t.realized_pnl ?? 0);
    const pnlOk =
      filterPnl === "all" ||
      (filterPnl === "profit" ? pnl > 0 : pnl <= 0);
    return sideOk && pnlOk;
  });

  if (!activeAsset) {
    return (
      <EmptyState
        title="No trading instruments active"
        description="Configure instruments in trading_assets to begin."
      />
    );
  }

  return (
    <div ref={workspaceRef} className="space-y-3 bg-[#F5F7FB]">
      {/* Permanent Real Market Data · Virtual Execution Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E4E9F2] text-xs">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-[#EEF3FE] text-[#2B59E6] font-extrabold text-[11px] tracking-wide">
            REAL MARKET DATA · VIRTUAL EXECUTION
          </span>
          <span className="text-[#5B667A]">
            Market prices are sourced from the configured data provider. All orders and account balances are virtual and do not represent real trades.
          </span>
        </div>
        <div className="text-[11px] text-[#5B667A] font-mono">
          {marketData?.providerLabel ?? "Provider"} •{" "}
          {marketData?.lastValidAt
            ? `Updated ${formatDateTimeIN(marketData.lastValidAt)}`
            : "No feed timestamp"}
        </div>
      </div>

      {/* Top Instrument & Account Bar */}
      <Card className="p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <select
            aria-label="Select trading instrument"
            value={activeAsset.id}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedAssetId(id);
              savePreferences(id, timeframe, chartType, showVolume);
            }}
            className="px-3 py-2 rounded-xl border border-[#E4E9F2] bg-[#F5F7FB] text-sm font-bold text-[#111827]"
          >
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.symbol} — {a.name}
              </option>
            ))}
          </select>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold font-mono tabular-nums text-[#111827]">
                {currentPrice != null ? formatINR(currentPrice) : "—"}
              </span>

              {marketData?.feedStatus === "live" ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#128F5A]/10 text-[#128F5A] text-[10px] font-bold">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#128F5A]" />
                  LIVE
                </span>
              ) : marketData?.feedStatus === "delayed" ? (
                <span className="px-2 py-0.5 rounded-full bg-[#C4912C]/15 text-[#9A6F18] text-[10px] font-bold">
                  DELAYED ({Math.round((marketData.delaySeconds || 0) / 60)}m)
                </span>
              ) : marketData?.feedStatus === "closed" ? (
                <span className="px-2 py-0.5 rounded-full bg-[#EFF3F9] text-[#5B667A] text-[10px] font-bold">
                  MARKET CLOSED
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-[#D63B3B]/10 text-[#D63B3B] text-[10px] font-bold">
                  LIVE DATA UNAVAILABLE
                </span>
              )}

              <button
                type="button"
                onClick={() => void fetchMarketFeed(activeAsset.id, timeframe)}
                title="Refresh market data"
                className="p-1 rounded-lg hover:bg-[#EFF3F9] text-[#5B667A]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingFeed ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5B667A]">
              <span
                className={`font-mono font-bold ${
                  dailyChangePct >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
                }`}
              >
                {currentPrice != null ? formatPercent(dailyChangePct) : "—"}
              </span>
              {marketData?.fxRate ? (
                <span>
                  • Source: {marketData.sourceCurrency}{" "}
                  {marketData.sourcePrice} × USD/INR {marketData.fxRate}
                </span>
              ) : null}
              {marketData?.conversionMethodology ? (
                <span className="hidden md:inline">
                  ({marketData.conversionMethodology})
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Account Summary Pills */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2]">
            <div className="text-[10px] font-bold uppercase text-[#5B667A]">
              Available
            </div>
            <div className="font-mono font-bold text-[#111827]">
              {formatINR(walletBalance)}
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2]">
            <div className="text-[10px] font-bold uppercase text-[#5B667A]">
              Open P/L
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
            <div className="text-[10px] font-bold uppercase text-[#5B667A]">
              Equity
            </div>
            <div className="font-mono font-bold text-[#2B59E6]">
              {formatINR(liveEquity)}
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F5F7FB] border border-[#E4E9F2]">
            <div className="text-[10px] font-bold uppercase text-[#5B667A]">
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

      {isUnavailable ? (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#D63B3B]/10 border border-[#D63B3B]/30 text-xs text-[#D63B3B] font-semibold">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            LIVE DATA UNAVAILABLE ({marketData?.errorMessage ?? "Feed unreachable"}). New market orders are disabled. Existing positions and history remain preserved.
          </span>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-[#D63B3B]/10 border border-[#D63B3B]/30 text-xs text-[#D63B3B] font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {success ? (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-[#128F5A]/10 border border-[#128F5A]/30 text-xs text-[#128F5A] font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      ) : null}

      {/* Main Trading Workspace: ~70% Chart / ~30% Order Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Chart Card */}
        <Card className="lg:col-span-8 xl:col-span-9 overflow-hidden">
          {/* Compact Chart Top Toolbar */}
          <div className="px-3 py-2 border-b border-[#E4E9F2] flex flex-wrap items-center justify-between gap-2 bg-white">
            {/* Timeframes */}
            <div className="flex flex-wrap items-center gap-0.5 bg-[#F5F7FB] p-1 rounded-xl border border-[#E4E9F2]">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => {
                    setTimeframe(tf);
                    savePreferences(activeAsset.id, tf, chartType, showVolume);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold ${
                    timeframe === tf
                      ? "bg-[#2B59E6] text-white"
                      : "text-[#5B667A] hover:text-[#111827]"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            {/* Chart Type & Controls */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <select
                aria-label="Chart Type"
                value={chartType}
                onChange={(e) => {
                  const ct = e.target.value as ChartType;
                  setChartType(ct);
                  savePreferences(activeAsset.id, timeframe, ct, showVolume);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-[#E4E9F2] bg-[#F5F7FB] text-xs font-semibold"
              >
                {CHART_TYPES.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setIndicatorModalOpen((o) => !o)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E4E9F2] bg-white hover:border-[#2B59E6] text-xs font-semibold"
              >
                <Activity className="h-3.5 w-3.5 text-[#2B59E6]" />
                Indicators ({indicators.filter((i) => i.visible).length})
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !showVolume;
                  setShowVolume(next);
                  savePreferences(activeAsset.id, timeframe, chartType, next);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                  showVolume && marketData?.hasRealVolume
                    ? "border-[#2B59E6] bg-[#EEF3FE] text-[#2B59E6]"
                    : "border-[#E4E9F2] text-[#5B667A]"
                }`}
              >
                Vol
              </button>

              <div className="flex items-center border border-[#E4E9F2] rounded-xl bg-[#F5F7FB] p-0.5">
                <button
                  type="button"
                  title="Zoom In"
                  onClick={() => chartRef.current?.zoomIn()}
                  className="p-1.5 hover:bg-white rounded-lg text-[#5B667A]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Zoom Out"
                  onClick={() => chartRef.current?.zoomOut()}
                  className="p-1.5 hover:bg-white rounded-lg text-[#5B667A]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Reset Chart"
                  onClick={() => chartRef.current?.resetChart()}
                  className="p-1.5 hover:bg-white rounded-lg text-[#5B667A]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Fullscreen"
                  onClick={toggleFullscreen}
                  className="p-1.5 hover:bg-white rounded-lg text-[#5B667A]"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Indicator Picker Drawer */}
          {indicatorModalOpen ? (
            <div className="p-3 bg-[#FAFBFE] border-b border-[#E4E9F2] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="search"
                  value={indicatorSearch}
                  onChange={(e) => setIndicatorSearch(e.target.value)}
                  placeholder="Search indicators (SMA, EMA, RSI, MACD, BB, VWAP...)"
                  className="px-3 py-1.5 rounded-xl border border-[#E4E9F2] bg-white w-full sm:w-72"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveIndicators(indicators);
                    setIndicatorModalOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#2B59E6] text-white font-semibold"
                >
                  Save Indicator Layout
                </button>
              </div>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">
                {INDICATOR_CATALOG.filter(
                  (item) =>
                    !indicatorSearch.trim() ||
                    item.name
                      .toLowerCase()
                      .includes(indicatorSearch.toLowerCase()) ||
                    item.category
                      .toLowerCase()
                      .includes(indicatorSearch.toLowerCase())
                ).map((item) => {
                  const active = indicators.find((i) => i.id === item.id);
                  const visible = Boolean(active?.visible);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#E4E9F2]"
                    >
                      <label className="flex items-center gap-2 cursor-pointer truncate">
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setIndicators((prev) => {
                              const exists = prev.some((p) => p.id === item.id);
                              const next = exists
                                ? prev.map((p) =>
                                    p.id === item.id ? { ...p, visible: checked } : p
                                  )
                                : [...prev, { ...item, visible: checked }];
                              saveIndicators(next);
                              return next;
                            });
                          }}
                          className="h-3.5 w-3.5 accent-[#2B59E6]"
                        />
                        <span className="font-semibold truncate">{item.name}</span>
                      </label>
                      {active ? (
                        <input
                          type="number"
                          min={2}
                          max={200}
                          value={active.period}
                          onChange={(e) => {
                            const pVal = Math.max(2, Number(e.target.value));
                            setIndicators((prev) =>
                              prev.map((p) =>
                                p.id === item.id ? { ...p, period: pVal } : p
                              )
                            );
                          }}
                          className="w-12 px-1.5 py-0.5 rounded border border-[#E4E9F2] font-mono text-[11px]"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* OHLCV Readout Bar */}
          <div className="px-3 py-1.5 bg-[#FAFBFE] border-b border-[#E4E9F2] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#5B667A]">
            {latestCandle ? (
              <div className="flex flex-wrap items-center gap-3">
                <span>O: <strong className="text-[#111827]">{formatINR(latestCandle.open)}</strong></span>
                <span>H: <strong className="text-[#128F5A]">{formatINR(latestCandle.high)}</strong></span>
                <span>L: <strong className="text-[#D63B3B]">{formatINR(latestCandle.low)}</strong></span>
                <span>C: <strong className="text-[#111827]">{formatINR(latestCandle.close)}</strong></span>
                <span>
                  Vol:{" "}
                  {marketData?.hasRealVolume && latestCandle.volume != null
                    ? latestCandle.volume.toLocaleString("en-IN")
                    : "Unavailable for feed"}
                </span>
              </div>
            ) : (
              <span>No candle data available</span>
            )}
            <div className="flex items-center gap-2 font-sans">
              <span>Tool: <strong className="text-[#111827]">{activeTool.replaceAll("_", " ")}</strong></span>
            </div>
          </div>

          {/* Drawing Tools Rail + Chart */}
          <div className="flex flex-col sm:flex-row">
            <div className="flex sm:flex-col items-center gap-1 p-1.5 bg-[#FAFBFE] border-b sm:border-b-0 sm:border-r border-[#E4E9F2] overflow-x-auto sm:overflow-visible shrink-0">
              {DRAWING_TOOLS.map((tool) => {
                const Icon = tool.icon;
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    title={tool.label}
                    onClick={() => setActiveTool(tool.id)}
                    className={`p-1.5 rounded-lg border shrink-0 ${
                      active
                        ? "bg-[#EEF3FE] border-[#2B59E6] text-[#2B59E6]"
                        : "border-transparent text-[#5B667A] hover:bg-[#EFF3F9]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}

              <div className="h-px w-5 bg-[#E4E9F2] hidden sm:block my-0.5" />
              <div className="flex sm:flex-col items-center gap-1">
                {DRAWING_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={`Color ${c}`}
                    onClick={() => setDrawingColor(c)}
                    className={`h-3.5 w-3.5 rounded-full border ${
                      drawingColor === c ? "ring-2 ring-offset-1 ring-[#111827]" : ""
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="button"
                title="Cycle line thickness"
                onClick={() => setDrawingWidth((w) => (w === 3 ? 1 : w + 1))}
                className="p-1.5 rounded-lg text-[10px] font-bold text-[#5B667A] hover:bg-[#EFF3F9]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Undo"
                disabled={currentDrawings.length === 0}
                onClick={handleUndoDrawing}
                className="p-1.5 rounded-lg text-[#5B667A] hover:bg-[#EFF3F9] disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Redo"
                disabled={redoStack.length === 0}
                onClick={handleRedoDrawing}
                className="p-1.5 rounded-lg text-[#5B667A] hover:bg-[#EFF3F9] disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Clear all drawings"
                disabled={currentDrawings.length === 0}
                onClick={handleClearDrawings}
                className="p-1.5 rounded-lg text-[#D63B3B] hover:bg-[#D63B3B]/10 disabled:opacity-35"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 min-w-0 p-1 bg-white">
              {candles.length === 0 ? (
                <EmptyState
                  title="Historical chart data unavailable"
                  description={
                    marketData?.errorMessage ??
                    "Unable to load candles from the market data provider."
                  }
                />
              ) : (
                <TerminalChart
                  ref={chartRef}
                  candles={candles}
                  chartType={chartType}
                  indicators={indicators}
                  showVolume={showVolume}
                  hasRealVolume={Boolean(marketData?.hasRealVolume)}
                  activeTool={activeTool}
                  drawings={currentDrawings}
                  drawingColor={drawingColor}
                  drawingWidth={drawingWidth}
                  positions={activeAssetPositions}
                  onAddDrawing={handleAddDrawing}
                  onDeleteDrawing={handleDeleteDrawing}
                  onChartCrosshairMove={setHoveredCandle}
                />
              )}
            </div>
          </div>
        </Card>

        {/* Right Order Execution Panel (Collapsible on mobile/tablet) */}
        <Card className="lg:col-span-4 xl:col-span-3">
          <div className="px-4 py-3 border-b border-[#E4E9F2] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#111827]">
                Virtual Order Ticket
              </h2>
              <p className="text-[11px] text-[#5B667A]">
                {activeAsset.symbol} • Min {formatINR(activeAsset.min_order_inr)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileOrderOpen((o) => !o)}
              className="lg:hidden p-1.5 rounded-lg border border-[#E4E9F2] text-[#5B667A]"
            >
              {mobileOrderOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>

          {mobileOrderOpen ? (
            <div className="p-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSide("buy")}
                  className={`py-2.5 rounded-xl font-bold border ${
                    side === "buy"
                      ? "bg-[#128F5A] text-white border-[#128F5A]"
                      : "bg-[#F5F7FB] text-[#5B667A] border-[#E4E9F2]"
                  }`}
                >
                  BUY / LONG
                </button>
                <button
                  type="button"
                  onClick={() => setSide("sell")}
                  className={`py-2.5 rounded-xl font-bold border ${
                    side === "sell"
                      ? "bg-[#D63B3B] text-white border-[#D63B3B]"
                      : "bg-[#F5F7FB] text-[#5B667A] border-[#E4E9F2]"
                  }`}
                >
                  SELL / SHORT
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-[#111827]">Order Type</label>
                <select
                  value={orderType}
                  onChange={(e) =>
                    setOrderType(e.target.value as "market" | "limit" | "stop")
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] bg-white font-semibold"
                >
                  <option value="market">Market Order</option>
                  <option value="limit">Limit Order (Pending)</option>
                  <option value="stop">Stop Order (Pending)</option>
                </select>
              </div>

              {orderType !== "market" ? (
                <div className="space-y-1">
                  <label className="font-semibold text-[#111827]">
                    {orderType === "limit" ? "Limit Price (₹)" : "Trigger Price (₹)"}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={requestedPrice}
                    onChange={(e) => setRequestedPrice(e.target.value)}
                    placeholder={currentPrice ? String(currentPrice) : "Enter ₹ price"}
                    className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono"
                  />
                </div>
              ) : null}

              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <label className="font-semibold text-[#111827]">
                    Margin (INR)
                  </label>
                  <span className="font-mono text-[#5B667A]">
                    Avail: {formatINR(walletBalance)}
                  </span>
                </div>
                <input
                  type="number"
                  min={Number(activeAsset.min_order_inr)}
                  step={100}
                  value={amountInr}
                  onChange={(e) => setAmountInr(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono font-bold text-sm"
                />
                {walletBalance > 0 ? (
                  <div className="grid grid-cols-4 gap-1">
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
                        className="py-1 rounded-lg bg-[#F5F7FB] border border-[#E4E9F2] hover:border-[#2B59E6] font-semibold text-[#5B667A]"
                      >
                        {pct === 0.95 ? "Max" : `${pct * 100}%`}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-semibold text-[#111827]">
                    Stop Loss (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E4E9F2] font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#111827]">
                    Take Profit (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E4E9F2] font-mono"
                  />
                </div>
              </div>

              {/* Risk & Cost Breakdown */}
              <div className="rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] p-3 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#5B667A]">Est. Position Size</span>
                  <span className="font-mono font-semibold">
                    {estQuantity.toFixed(4)} units
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5B667A]">Est. Spread / Fee</span>
                  <span className="font-mono">
                    {formatINR(estSpread)} / {formatINR(estFee)}
                  </span>
                </div>
                {estLossAtSl != null ? (
                  <div className="flex justify-between text-[#D63B3B]">
                    <span>Est. Loss at SL</span>
                    <span className="font-mono font-bold">
                      -{formatINR(estLossAtSl)}
                    </span>
                  </div>
                ) : null}
                {rrRatio ? (
                  <div className="flex justify-between text-[#128F5A]">
                    <span>Risk / Reward</span>
                    <span className="font-mono font-bold">1 : {rrRatio}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-[#E4E9F2] pt-1.5 font-bold text-[#111827]">
                  <span>Total Margin + Fee</span>
                  <span className="font-mono">
                    {formatINR(amountInr + (orderType === "market" ? estFee : 0))}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={
                  submitting ||
                  (orderType === "market" && isUnavailable) ||
                  amountInr <= 0
                }
                onClick={() => setConfirmOpen(true)}
                className={`w-full py-2.5 rounded-xl text-white font-bold disabled:opacity-50 ${
                  side === "buy"
                    ? "bg-[#128F5A] hover:bg-[#0E7A4C]"
                    : "bg-[#D63B3B] hover:bg-[#B82F2F]"
                }`}
              >
                {orderType === "market" && isUnavailable
                  ? "Live Data Unavailable"
                  : `Review ${side.toUpperCase()} Order`}
              </button>
            </div>
          ) : null}
        </Card>
      </div>

      {/* Order Confirmation Modal */}
      {confirmOpen ? (
        <div className="fixed inset-0 z-50 bg-[#111827]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4E9F2] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl text-xs">
            <h3 className="text-base font-bold text-[#111827]">
              Confirm Virtual {side.toUpperCase()} Order
            </h3>
            <div className="rounded-xl bg-[#F5F7FB] border border-[#E4E9F2] p-3.5 space-y-2">
              <div className="flex justify-between">
                <span className="text-[#5B667A]">Instrument</span>
                <span className="font-bold">{activeAsset.symbol}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B667A]">Type / Side</span>
                <span className="font-bold uppercase">
                  {orderType} • {side}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B667A]">Margin</span>
                <span className="font-mono font-bold">{formatINR(amountInr)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5B667A]">Reference Price</span>
                <span className="font-mono font-bold">
                  {formatINR(refOrderPrice)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E4E9F2] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={submitConfirmedOrder}
                className="px-4 py-2 rounded-xl bg-[#2B59E6] text-white font-bold"
              >
                {submitting ? "Submitting..." : "Execute Virtual Order"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit SL/TP Modal */}
      {editingPos ? (
        <div className="fixed inset-0 z-50 bg-[#111827]/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSlTp}
            className="bg-white border border-[#E4E9F2] rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl text-xs"
          >
            <h3 className="text-base font-bold text-[#111827]">
              Update Stop Loss / Take Profit
            </h3>
            <div className="space-y-1">
              <label className="font-semibold">Stop Loss (₹)</label>
              <input
                type="number"
                step="0.01"
                value={editSl}
                onChange={(e) => setEditSl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Take Profit (₹)</label>
              <input
                type="number"
                step="0.01"
                value={editTp}
                onChange={(e) => setEditTp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E4E9F2] font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPos(null)}
                className="px-3.5 py-2 rounded-xl border border-[#E4E9F2] font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#2B59E6] text-white font-bold"
              >
                Save SL/TP
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Bottom Workspace: 5 Tabs + Filters + Pagination */}
      <Card>
        <div className="px-4 py-3 border-b border-[#E4E9F2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "positions", label: `Positions (${openPositions.length})` },
                { id: "open_orders", label: `Open Orders (${pendingOrders.length})` },
                { id: "order_history", label: `Order History (${orders.length})` },
                { id: "trade_history", label: `Trade History (${closedPositions.length})` },
                { id: "account_history", label: "Account History" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setBottomTab(t.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  bottomTab === t.id
                    ? "bg-[#2B59E6] text-white"
                    : "bg-[#F5F7FB] text-[#5B667A] hover:text-[#111827]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {bottomTab === "order_history" || bottomTab === "trade_history" ? (
            <div className="flex items-center gap-2 text-xs">
              <select
                value={filterSide}
                onChange={(e) =>
                  setFilterSide(e.target.value as "all" | "buy" | "sell")
                }
                className="px-2.5 py-1 rounded-lg border border-[#E4E9F2] bg-white"
              >
                <option value="all">All Sides</option>
                <option value="buy">Buy / Long</option>
                <option value="sell">Sell / Short</option>
              </select>
              {bottomTab === "trade_history" ? (
                <select
                  value={filterPnl}
                  onChange={(e) =>
                    setFilterPnl(e.target.value as "all" | "profit" | "loss")
                  }
                  className="px-2.5 py-1 rounded-lg border border-[#E4E9F2] bg-white"
                >
                  <option value="all">All P/L</option>
                  <option value="profit">Profitable</option>
                  <option value="loss">Losses</option>
                </select>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Tab 1: Positions */}
        {bottomTab === "positions" ? (
          openPositions.length === 0 ? (
            <EmptyState
              title="No open positions"
              description="Place an order in the execution panel to open a virtual position."
            />
          ) : (
            <div className="tv-table-wrap">
              <table>
                <thead>
                  <tr className="text-left text-[11px] font-semibold uppercase text-[#5B667A]">
                    <th className="px-4 py-2.5">Instrument</th>
                    <th className="px-4 py-2.5">Side</th>
                    <th className="px-4 py-2.5 text-right">Size</th>
                    <th className="px-4 py-2.5 text-right">Margin</th>
                    <th className="px-4 py-2.5 text-right">Entry</th>
                    <th className="px-4 py-2.5 text-right">Market</th>
                    <th className="px-4 py-2.5 text-right">SL / TP</th>
                    <th className="px-4 py-2.5 text-right">Unrealized P/L</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E9F2] text-xs">
                  {openPositions.map((pos) => {
                    const assetInfo = Array.isArray(pos.trading_assets)
                      ? pos.trading_assets[0]
                      : pos.trading_assets;
                    const isCurr = activeAsset && pos.asset_id === activeAsset.id;
                    const curr =
                      isCurr && currentPrice != null
                        ? currentPrice
                        : Number(assetInfo?.current_price ?? pos.entry_price);
                    const unrealized =
                      pos.direction === "long"
                        ? (curr - Number(pos.entry_price)) * Number(pos.quantity)
                        : (Number(pos.entry_price) - curr) * Number(pos.quantity);
                    const pct =
                      Number(pos.margin_inr) > 0
                        ? (unrealized / Number(pos.margin_inr)) * 100
                        : 0;
                    return (
                      <tr key={pos.id} className="hover:bg-[#F5F7FB]">
                        <td className="px-4 py-2.5 font-bold">
                          {assetInfo?.symbol ?? "XAUINR"}
                          <div className="text-[10px] font-normal text-[#5B667A]">
                            {formatDateTimeIN(pos.opened_at)}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 uppercase font-bold">
                          <span
                            className={
                              pos.direction === "long"
                                ? "text-[#128F5A]"
                                : "text-[#D63B3B]"
                            }
                          >
                            {pos.direction}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {Number(pos.quantity).toFixed(4)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(pos.margin_inr)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(pos.entry_price)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          {formatINR(curr)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[11px]">
                          <div>{pos.stop_loss ? formatINR(pos.stop_loss) : "—"}</div>
                          <div>{pos.take_profit ? formatINR(pos.take_profit) : "—"}</div>
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-bold ${
                            unrealized >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
                          }`}
                        >
                          {unrealized >= 0 ? "+" : ""}
                          {formatINR(unrealized)} ({formatPercent(pct)})
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPos(pos);
                              setEditSl(pos.stop_loss ? String(pos.stop_loss) : "");
                              setEditTp(pos.take_profit ? String(pos.take_profit) : "");
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[#E4E9F2] font-semibold hover:border-[#2B59E6]"
                          >
                            SL/TP
                          </button>
                          <button
                            type="button"
                            disabled={closingId === pos.id || isUnavailable}
                            onClick={() => handleClosePosition(pos.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#111827] hover:bg-[#2B59E6] text-white font-semibold disabled:opacity-40"
                          >
                            {closingId === pos.id ? "..." : "Close"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : null}

        {/* Tab 2: Open Orders */}
        {bottomTab === "open_orders" ? (
          pendingOrders.length === 0 ? (
            <EmptyState
              title="No pending Limit or Stop orders"
              description="Pending Limit and Stop orders appear here until triggered or cancelled."
            />
          ) : (
            <div className="tv-table-wrap">
              <table>
                <thead>
                  <tr className="text-left text-[11px] font-semibold uppercase text-[#5B667A]">
                    <th className="px-4 py-2.5">Order ID</th>
                    <th className="px-4 py-2.5">Instrument</th>
                    <th className="px-4 py-2.5">Type / Side</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-right">Trigger Price</th>
                    <th className="px-4 py-2.5">Created</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E9F2] text-xs">
                  {pendingOrders.map((o) => {
                    const a = Array.isArray(o.trading_assets)
                      ? o.trading_assets[0]
                      : o.trading_assets;
                    return (
                      <tr key={o.id}>
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          {o.id.slice(0, 8)}
                        </td>
                        <td className="px-4 py-2.5 font-bold">
                          {a?.symbol ?? "XAUINR"}
                        </td>
                        <td className="px-4 py-2.5 uppercase font-semibold">
                          {o.order_type} • {o.side}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(o.amount_inr)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(o.trigger_price ?? o.requested_price)}
                        </td>
                        <td className="px-4 py-2.5 text-[#5B667A]">
                          {formatDateTimeIN(o.created_at)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={cancellingId === o.id}
                            onClick={() => handleCancelOrder(o.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#D63B3B]/10 text-[#D63B3B] font-semibold"
                          >
                            {cancellingId === o.id ? "..." : "Cancel"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : null}

        {/* Tab 3: Order History */}
        {bottomTab === "order_history" ? (
          <div className="tv-table-wrap">
            <table>
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase text-[#5B667A]">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Instrument</th>
                  <th className="px-4 py-2.5">Type / Side</th>
                  <th className="px-4 py-2.5 text-right">Margin</th>
                  <th className="px-4 py-2.5 text-right">Exec Price</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F2] text-xs">
                {filteredOrders
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((o) => {
                    const a = Array.isArray(o.trading_assets)
                      ? o.trading_assets[0]
                      : o.trading_assets;
                    return (
                      <tr key={o.id}>
                        <td className="px-4 py-2.5 text-[#5B667A]">
                          {formatDateTimeIN(o.created_at)}
                        </td>
                        <td className="px-4 py-2.5 font-bold">
                          {a?.symbol ?? "XAUINR"}
                        </td>
                        <td className="px-4 py-2.5 uppercase">
                          {o.order_type} • {o.side}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(o.amount_inr)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {o.executed_price
                            ? formatINR(o.executed_price)
                            : formatINR(o.requested_price)}
                        </td>
                        <td className="px-4 py-2.5 capitalize font-semibold">
                          {o.status}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* Tab 4: Trade History */}
        {bottomTab === "trade_history" ? (
          <div className="tv-table-wrap">
            <table>
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase text-[#5B667A]">
                  <th className="px-4 py-2.5">Instrument</th>
                  <th className="px-4 py-2.5">Dir</th>
                  <th className="px-4 py-2.5 text-right">Entry → Exit</th>
                  <th className="px-4 py-2.5 text-right">Fees</th>
                  <th className="px-4 py-2.5 text-right">Net P/L</th>
                  <th className="px-4 py-2.5">Closed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F2] text-xs">
                {filteredTrades
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((t) => {
                    const a = Array.isArray(t.trading_assets)
                      ? t.trading_assets[0]
                      : t.trading_assets;
                    const pnl = Number(t.realized_pnl ?? 0);
                    return (
                      <tr key={t.id}>
                        <td className="px-4 py-2.5 font-bold">
                          {a?.symbol ?? "XAUINR"}
                        </td>
                        <td className="px-4 py-2.5 uppercase font-semibold">
                          {t.direction}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(t.entry_price)} → {formatINR(t.exit_price)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(t.fee_paid)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-bold ${
                            pnl >= 0 ? "text-[#128F5A]" : "text-[#D63B3B]"
                          }`}
                        >
                          {pnl >= 0 ? "+" : ""}
                          {formatINR(pnl)}
                        </td>
                        <td className="px-4 py-2.5 text-[#5B667A]">
                          {formatDateTimeIN(t.closed_at)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* Tab 5: Account History */}
        {bottomTab === "account_history" ? (
          <div className="tv-table-wrap">
            <table>
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase text-[#5B667A]">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E9F2] text-xs">
                {accountLedger
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((tx) => {
                    const isCredit =
                      Number(tx.resulting_balance) >= Number(tx.previous_balance);
                    return (
                      <tr key={tx.id}>
                        <td className="px-4 py-2.5 text-[#5B667A]">
                          {formatDateTimeIN(tx.created_at)}
                        </td>
                        <td className="px-4 py-2.5 capitalize">
                          {tx.tx_type.replaceAll("_", " ")}
                        </td>
                        <td className="px-4 py-2.5">{tx.description}</td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-bold ${
                            isCredit ? "text-[#128F5A]" : "text-[#D63B3B]"
                          }`}
                        >
                          {isCredit ? "+" : "-"}
                          {formatINR(tx.amount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {formatINR(tx.resulting_balance)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* Pagination Controls */}
        {(bottomTab === "order_history" ||
          bottomTab === "trade_history" ||
          bottomTab === "account_history") && (
          <div className="px-4 py-2.5 border-t border-[#E4E9F2] flex items-center justify-between text-xs text-[#5B667A]">
            <span>Page {page}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-[#E4E9F2] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-lg border border-[#E4E9F2]"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
