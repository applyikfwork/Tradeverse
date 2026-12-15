"use client";

import { useEffect, useImperativeHandle, useRef, forwardRef } from "react";
import {
  createChart,
  createSeriesMarkers,
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type SeriesMarker,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import type { NormalizedCandle } from "@/lib/market-data/adapter";
import {
  calcATR,
  calcBollinger,
  calcCCI,
  calcEMA,
  calcMACD,
  calcRSI,
  calcSMA,
  calcStochastic,
  calcVWAP,
  toHeikinAshi,
  type ChartType,
  type IndicatorConfig,
} from "@/lib/trading/indicators";

export type DrawingToolType =
  | "cursor"
  | "trendline"
  | "hline"
  | "vline"
  | "ray"
  | "extended_line"
  | "parallel_channel"
  | "rectangle"
  | "price_range"
  | "fib_retracement"
  | "fib_extension"
  | "long_position"
  | "short_position"
  | "text_note"
  | "price_alert"
  | "eraser";

export interface ChartDrawingObject {
  id: string;
  drawing_type: DrawingToolType;
  points: { time: number; price: number }[];
  style: {
    color: string;
    lineWidth: number;
  };
  label?: string;
}

export interface PositionOverlay {
  id: string;
  direction: string;
  entry_price: number;
  stop_loss: number | null;
  take_profit: number | null;
  opened_at: string;
}

export interface TerminalChartHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitContent: () => void;
  resetChart: () => void;
}

const SINGLE_CLICK_TOOLS = new Set<DrawingToolType>([
  "hline",
  "vline",
  "text_note",
  "price_alert",
]);

export const TerminalChart = forwardRef<
  TerminalChartHandle,
  {
    candles: NormalizedCandle[];
    chartType: ChartType;
    indicators: IndicatorConfig[];
    showVolume: boolean;
    hasRealVolume: boolean;
    activeTool: DrawingToolType;
    drawings: ChartDrawingObject[];
    drawingColor: string;
    drawingWidth: number;
    positions: PositionOverlay[];
    onAddDrawing: (d: ChartDrawingObject) => void;
    onDeleteDrawing: (id: string) => void;
    onChartCrosshairMove?: (candle: NormalizedCandle | null) => void;
  }
>(function TerminalChart(
  {
    candles,
    chartType,
    indicators,
    showVolume,
    hasRealVolume,
    activeTool,
    drawings,
    drawingColor,
    drawingWidth,
    positions,
    onAddDrawing,
    onDeleteDrawing,
    onChartCrosshairMove,
  },
  ref
) {
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const oscContainerRef = useRef<HTMLDivElement>(null);
  const mainChartRef = useRef<IChartApi | null>(null);
  const oscChartRef = useRef<IChartApi | null>(null);

  const activeToolRef = useRef(activeTool);
  const drawingColorRef = useRef(drawingColor);
  const drawingWidthRef = useRef(drawingWidth);
  const drawingsRef = useRef(drawings);
  const pendingPointRef = useRef<{ time: number; price: number } | null>(null);
  const onAddRef = useRef(onAddDrawing);
  const onDeleteRef = useRef(onDeleteDrawing);

  useEffect(() => {
    activeToolRef.current = activeTool;
    pendingPointRef.current = null;
  }, [activeTool]);

  useEffect(() => {
    drawingColorRef.current = drawingColor;
    drawingWidthRef.current = drawingWidth;
    drawingsRef.current = drawings;
  }, [drawingColor, drawingWidth, drawings]);

  useEffect(() => {
    onAddRef.current = onAddDrawing;
    onDeleteRef.current = onDeleteDrawing;
  }, [onAddDrawing, onDeleteDrawing]);

  useImperativeHandle(ref, () => ({
    zoomIn() {
      const ts = mainChartRef.current?.timeScale();
      if (!ts) return;
      const range = ts.getVisibleLogicalRange();
      if (!range) return;
      const span = range.to - range.from;
      const delta = span * 0.15;
      ts.setVisibleLogicalRange({
        from: range.from + delta,
        to: range.to - delta,
      });
    },
    zoomOut() {
      const ts = mainChartRef.current?.timeScale();
      if (!ts) return;
      const range = ts.getVisibleLogicalRange();
      if (!range) return;
      const span = range.to - range.from;
      const delta = span * 0.2;
      ts.setVisibleLogicalRange({
        from: range.from - delta,
        to: range.to + delta,
      });
    },
    fitContent() {
      mainChartRef.current?.timeScale().fitContent();
      oscChartRef.current?.timeScale().fitContent();
    },
    resetChart() {
      mainChartRef.current?.timeScale().fitContent();
      mainChartRef.current?.priceScale("right").applyOptions({ autoScale: true });
      oscChartRef.current?.timeScale().fitContent();
    },
  }));

  const activeOscillators = indicators.filter(
    (ind) => ind.visible && ind.placement === "oscillator"
  );

  useEffect(() => {
    const mainEl = mainContainerRef.current;
    if (!mainEl) return;

    const mainHeight = activeOscillators.length > 0 ? 370 : 480;
    const chart = createChart(mainEl, {
      layout: {
        background: { type: ColorType.Solid, color: "#FFFFFF" },
        textColor: "#5B667A",
        fontFamily: "var(--font-jetbrains-mono), monospace",
      },
      grid: {
        vertLines: { color: "#F1F4F9" },
        horzLines: { color: "#F1F4F9" },
      },
      crosshair: {
        vertLine: { color: "#2B59E6", width: 1, style: LineStyle.Dashed },
        horzLine: { color: "#2B59E6", width: 1, style: LineStyle.Dashed },
      },
      width: mainEl.clientWidth,
      height: mainHeight,
      rightPriceScale: { borderColor: "#E4E9F2" },
      timeScale: {
        borderColor: "#E4E9F2",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const displayCandles =
      chartType === "heikin_ashi" ? toHeikinAshi(candles) : candles;

    let primarySeries: ISeriesApi<SeriesType>;

    if (chartType === "line") {
      const s = chart.addSeries(LineSeries, {
        color: "#2B59E6",
        lineWidth: 2,
      });
      s.setData(
        displayCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.close,
        }))
      );
      primarySeries = s;
    } else if (chartType === "area") {
      const s = chart.addSeries(AreaSeries, {
        lineColor: "#2B59E6",
        topColor: "rgba(43, 89, 230, 0.22)",
        bottomColor: "rgba(43, 89, 230, 0.02)",
        lineWidth: 2,
      });
      s.setData(
        displayCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.close,
        }))
      );
      primarySeries = s;
    } else if (chartType === "bar") {
      const s = chart.addSeries(BarSeries, {
        upColor: "#128F5A",
        downColor: "#D63B3B",
      });
      s.setData(
        displayCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
      primarySeries = s;
    } else if (chartType === "hollow") {
      const s = chart.addSeries(CandlestickSeries, {
        upColor: "transparent",
        downColor: "#D63B3B",
        borderUpColor: "#128F5A",
        borderDownColor: "#D63B3B",
        wickUpColor: "#128F5A",
        wickDownColor: "#D63B3B",
      });
      s.setData(
        displayCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
      primarySeries = s;
    } else {
      const s = chart.addSeries(CandlestickSeries, {
        upColor: "#128F5A",
        downColor: "#D63B3B",
        borderVisible: false,
        wickUpColor: "#128F5A",
        wickDownColor: "#D63B3B",
      });
      s.setData(
        displayCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
      primarySeries = s;
    }

    // Genuine Volume Histogram (never invented)
    if (showVolume && hasRealVolume && candles.length > 0) {
      const volSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
      });
      chart.priceScale("volume").applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      volSeries.setData(
        candles
          .filter((c) => c.volume != null)
          .map((c) => ({
            time: c.time as UTCTimestamp,
            value: c.volume!,
            color:
              c.close >= c.open
                ? "rgba(18, 143, 90, 0.25)"
                : "rgba(214, 59, 59, 0.25)",
          }))
      );
    }

    // Overlay Indicators
    for (const ind of indicators) {
      if (!ind.visible || ind.placement !== "overlay") continue;
      if (ind.id === "sma") {
        const s = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 2,
          priceLineVisible: false,
        });
        s.setData(
          calcSMA(candles, ind.period).map((d) => ({
            time: d.time as UTCTimestamp,
            value: d.value,
          }))
        );
      } else if (ind.id === "ema") {
        const s = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 2,
          priceLineVisible: false,
        });
        s.setData(
          calcEMA(candles, ind.period).map((d) => ({
            time: d.time as UTCTimestamp,
            value: d.value,
          }))
        );
      } else if (ind.id === "vwap" && hasRealVolume) {
        const s = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 2,
          priceLineVisible: false,
        });
        s.setData(
          calcVWAP(candles).map((d) => ({
            time: d.time as UTCTimestamp,
            value: d.value,
          }))
        );
      } else if (ind.id === "bb") {
        const { upper, lower } = calcBollinger(candles, ind.period, 2);
        const uS = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          priceLineVisible: false,
        });
        const lS = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          priceLineVisible: false,
        });
        uS.setData(upper.map((d) => ({ time: d.time as UTCTimestamp, value: d.value })));
        lS.setData(lower.map((d) => ({ time: d.time as UTCTimestamp, value: d.value })));
      }
    }

    // Render User Private Drawings
    const firstTime = candles[0]?.time ?? 0;
    const lastTime = candles[candles.length - 1]?.time ?? 0;

    for (const d of drawings) {
      const col = d.style?.color || "#2B59E6";
      const lw = (d.style?.lineWidth === 1 || d.style?.lineWidth === 3 ? d.style.lineWidth : 2) as 1 | 2 | 3;

      if (
        (d.drawing_type === "hline" || d.drawing_type === "price_alert") &&
        d.points[0]
      ) {
        primarySeries.createPriceLine({
          price: d.points[0].price,
          color: d.drawing_type === "price_alert" ? "#C4912C" : col,
          lineWidth: lw,
          lineStyle:
            d.drawing_type === "price_alert" ? LineStyle.Dotted : LineStyle.Dashed,
          axisLabelVisible: true,
          title:
            d.label ||
            (d.drawing_type === "price_alert" ? "ALERT" : "H-LINE"),
        });
      } else if (d.drawing_type === "text_note" && d.points[0]) {
        primarySeries.createPriceLine({
          price: d.points[0].price,
          color: col,
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: d.label || "NOTE",
        });
      } else if (
        (d.drawing_type === "trendline" ||
          d.drawing_type === "ray" ||
          d.drawing_type === "extended_line") &&
        d.points.length >= 2
      ) {
        const sorted = [...d.points].sort((a, b) => a.time - b.time);
        if (sorted[0].time !== sorted[1].time) {
          const slope =
            (sorted[1].price - sorted[0].price) /
            (sorted[1].time - sorted[0].time);
          const pts =
            d.drawing_type === "ray" && lastTime > sorted[1].time
              ? [
                  sorted[0],
                  {
                    time: lastTime,
                    price: Number(
                      (sorted[0].price + slope * (lastTime - sorted[0].time)).toFixed(2)
                    ),
                  },
                ]
              : d.drawing_type === "extended_line" && firstTime < lastTime
              ? [
                  {
                    time: firstTime,
                    price: Number(
                      (sorted[0].price + slope * (firstTime - sorted[0].time)).toFixed(2)
                    ),
                  },
                  {
                    time: lastTime,
                    price: Number(
                      (sorted[0].price + slope * (lastTime - sorted[0].time)).toFixed(2)
                    ),
                  },
                ]
              : sorted;

          const s = chart.addSeries(LineSeries, {
            color: col,
            lineWidth: lw,
            priceLineVisible: false,
            lastValueVisible: false,
          });
          s.setData(
            pts.map((p) => ({ time: p.time as UTCTimestamp, value: p.price }))
          );
        }
      } else if (
        (d.drawing_type === "fib_retracement" ||
          d.drawing_type === "fib_extension") &&
        d.points.length >= 2
      ) {
        const p1 = d.points[0].price;
        const p2 = d.points[1].price;
        const diff = p2 - p1;
        const ratios =
          d.drawing_type === "fib_retracement"
            ? [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
            : [0, 0.618, 1, 1.272, 1.618];
        for (const r of ratios) {
          primarySeries.createPriceLine({
            price: Number((p2 - diff * r).toFixed(2)),
            color: col,
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: `FIB ${(r * 100).toFixed(1)}%`,
          });
        }
      } else if (
        (d.drawing_type === "rectangle" ||
          d.drawing_type === "price_range" ||
          d.drawing_type === "parallel_channel" ||
          d.drawing_type === "long_position" ||
          d.drawing_type === "short_position") &&
        d.points.length >= 2
      ) {
        const highP = Math.max(d.points[0].price, d.points[1].price);
        const lowP = Math.min(d.points[0].price, d.points[1].price);
        primarySeries.createPriceLine({
          price: highP,
          color: d.drawing_type === "long_position" ? "#128F5A" : col,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: d.drawing_type === "long_position" ? "TARGET" : "TOP",
        });
        primarySeries.createPriceLine({
          price: lowP,
          color: d.drawing_type === "short_position" ? "#D63B3B" : col,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: d.drawing_type === "short_position" ? "STOP/LOW" : "BOTTOM",
        });
      }
    }

    // Open Position Entry / SL / TP Price Lines & Candle Markers
    const markers: SeriesMarker<Time>[] = [];
    for (const pos of positions) {
      const isLong = pos.direction === "long";
      primarySeries.createPriceLine({
        price: Number(pos.entry_price),
        color: "#2B59E6",
        lineWidth: 2,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: `${isLong ? "LONG" : "SHORT"} ENTRY`,
      });
      if (pos.stop_loss) {
        primarySeries.createPriceLine({
          price: Number(pos.stop_loss),
          color: "#D63B3B",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "SL",
        });
      }
      if (pos.take_profit) {
        primarySeries.createPriceLine({
          price: Number(pos.take_profit),
          color: "#128F5A",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "TP",
        });
      }

      const openSec = Math.floor(new Date(pos.opened_at).getTime() / 1000);
      let markerTime = lastTime;
      for (let i = candles.length - 1; i >= 0; i--) {
        if (candles[i].time <= openSec) {
          markerTime = candles[i].time;
          break;
        }
      }
      if (markerTime > 0) {
        markers.push({
          time: markerTime as UTCTimestamp,
          position: isLong ? "belowBar" : "aboveBar",
          color: isLong ? "#128F5A" : "#D63B3B",
          shape: isLong ? "arrowUp" : "arrowDown",
          text: isLong ? "LONG" : "SHORT",
        });
      }
    }

    if (markers.length > 0) {
      markers.sort((a, b) => Number(a.time) - Number(b.time));
      createSeriesMarkers(primarySeries, markers);
    }

    // Crosshair inspection callback
    const candleMap = new Map(candles.map((c) => [c.time, c]));
    chart.subscribeCrosshairMove((param) => {
      if (!onChartCrosshairMove) return;
      if (!param.time) {
        onChartCrosshairMove(null);
        return;
      }
      onChartCrosshairMove(candleMap.get(Number(param.time)) ?? null);
    });

    // Click handler for Drawing Tools & Eraser
    chart.subscribeClick((param) => {
      const tool = activeToolRef.current;
      if (tool === "cursor" || !param.point || !param.time) return;
      const price = primarySeries.coordinateToPrice(param.point.y);
      if (price === null || !Number.isFinite(price)) return;
      const roundedPrice = Number(price.toFixed(2));
      const t = Number(param.time);

      if (tool === "eraser") {
        // Delete closest drawing by price
        const list = drawingsRef.current;
        if (list.length === 0) return;
        let best = list[0];
        let bestDist = Infinity;
        for (const item of list) {
          for (const pt of item.points) {
            const dist = Math.abs(pt.price - roundedPrice);
            if (dist < bestDist) {
              bestDist = dist;
              best = item;
            }
          }
        }
        onDeleteRef.current(best.id);
        return;
      }

      if (SINGLE_CLICK_TOOLS.has(tool)) {
        let label = "";
        if (tool === "text_note") {
          label = window.prompt("Chart annotation label:", "Key Level") || "Note";
        }
        onAddRef.current({
          id: `${Date.now()}-${Math.random()}`,
          drawing_type: tool,
          points: [{ time: t, price: roundedPrice }],
          style: {
            color: drawingColorRef.current,
            lineWidth: drawingWidthRef.current,
          },
          label,
        });
        return;
      }

      if (!pendingPointRef.current) {
        pendingPointRef.current = { time: t, price: roundedPrice };
      } else {
        onAddRef.current({
          id: `${Date.now()}-${Math.random()}`,
          drawing_type: tool,
          points: [pendingPointRef.current, { time: t, price: roundedPrice }],
          style: {
            color: drawingColorRef.current,
            lineWidth: drawingWidthRef.current,
          },
        });
        pendingPointRef.current = null;
      }
    });

    chart.timeScale().fitContent();
    mainChartRef.current = chart;

    // Separate Oscillator Sub-Pane
    let oscChart: IChartApi | null = null;
    const oscEl = oscContainerRef.current;
    if (oscEl && activeOscillators.length > 0) {
      oscChart = createChart(oscEl, {
        layout: {
          background: { type: ColorType.Solid, color: "#FAFBFE" },
          textColor: "#5B667A",
          fontFamily: "var(--font-jetbrains-mono), monospace",
        },
        grid: {
          vertLines: { color: "#EFF3F9" },
          horzLines: { color: "#EFF3F9" },
        },
        width: oscEl.clientWidth,
        height: 130,
        rightPriceScale: { borderColor: "#E4E9F2" },
        timeScale: { borderColor: "#E4E9F2", timeVisible: true },
      });

      for (const osc of activeOscillators) {
        const s = oscChart.addSeries(LineSeries, {
          color: osc.color,
          lineWidth: 2,
          priceLineVisible: false,
        });
        let data: { time: number; value: number }[] = [];
        if (osc.id === "rsi") data = calcRSI(candles, osc.period);
        else if (osc.id === "macd") data = calcMACD(candles);
        else if (osc.id === "stoch") data = calcStochastic(candles, osc.period);
        else if (osc.id === "cci") data = calcCCI(candles, osc.period);
        else if (osc.id === "atr") data = calcATR(candles, osc.period);
        s.setData(data.map((d) => ({ time: d.time as UTCTimestamp, value: d.value })));
      }
      oscChart.timeScale().fitContent();
      oscChartRef.current = oscChart;
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: entry.contentRect.width });
          oscChart?.applyOptions({ width: entry.contentRect.width });
        }
      }
    });
    observer.observe(mainEl);

    return () => {
      observer.disconnect();
      chart.remove();
      oscChart?.remove();
      mainChartRef.current = null;
      oscChartRef.current = null;
    };
  }, [
    candles,
    chartType,
    indicators,
    showVolume,
    hasRealVolume,
    drawings,
    positions,
    activeOscillators.length,
    onChartCrosshairMove,
  ]);

  return (
    <div className="w-full space-y-1">
      <div
        ref={mainContainerRef}
        className={`w-full ${activeTool !== "cursor" ? "cursor-crosshair" : ""}`}
      />
      {activeOscillators.length > 0 ? (
        <div className="border-t border-[#E4E9F2] pt-1">
          <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5B667A]">
            Oscillators: {activeOscillators.map((o) => `${o.id.toUpperCase()}(${o.period})`).join(" • ")}
          </div>
          <div ref={oscContainerRef} className="w-full" />
        </div>
      ) : null}
    </div>
  );
});
