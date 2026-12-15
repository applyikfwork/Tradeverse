"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  createSeriesMarkers,
  CandlestickSeries,
  LineSeries,
  ColorType,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type IPriceLine,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "@/lib/trading/candles";

export type DrawingTool = "cursor" | "hline" | "trendline";

export interface ChartDrawing {
  id: string;
  type: "hline" | "trendline";
  price?: number;
  points?: { time: number; value: number }[];
}

export interface PositionOverlay {
  id: string;
  direction: string;
  entry_price: number;
  stop_loss: number | null;
  take_profit: number | null;
  opened_at: string;
}

export function CandlestickChart({
  candles,
  liveCandle,
  smaData,
  emaData,
  bbUpper,
  bbLower,
  showSMA,
  showEMA,
  showBB,
  activeTool,
  drawings,
  positions,
  onAddDrawing,
}: {
  candles: Candle[];
  liveCandle: Candle | null;
  smaData: { time: number; value: number }[];
  emaData: { time: number; value: number }[];
  bbUpper: { time: number; value: number }[];
  bbLower: { time: number; value: number }[];
  showSMA: boolean;
  showEMA: boolean;
  showBB: boolean;
  activeTool: DrawingTool;
  drawings: ChartDrawing[];
  positions: PositionOverlay[];
  onAddDrawing: (d: ChartDrawing) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const activeToolRef = useRef<DrawingTool>(activeTool);
  const pendingTrendPointRef = useRef<{ time: number; value: number } | null>(
    null
  );
  const onAddDrawingRef = useRef(onAddDrawing);

  useEffect(() => {
    activeToolRef.current = activeTool;
    if (activeTool !== "trendline") {
      pendingTrendPointRef.current = null;
    }
  }, [activeTool]);

  useEffect(() => {
    onAddDrawingRef.current = onAddDrawing;
  }, [onAddDrawing]);

  // Build chart & static overlays when candles/indicators/drawings/positions change
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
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
      width: el.clientWidth,
      height: 440,
      rightPriceScale: {
        borderColor: "#E4E9F2",
      },
      timeScale: {
        borderColor: "#E4E9F2",
        timeVisible: true,
        secondsVisible: true,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#128F5A",
      downColor: "#D63B3B",
      borderVisible: false,
      wickUpColor: "#128F5A",
      wickDownColor: "#D63B3B",
    });

    candleSeries.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    if (showSMA && smaData.length > 0) {
      const smaSeries = chart.addSeries(LineSeries, {
        color: "#2B59E6",
        lineWidth: 2,
        priceLineVisible: false,
      });
      smaSeries.setData(
        smaData.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
    }

    if (showEMA && emaData.length > 0) {
      const emaSeries = chart.addSeries(LineSeries, {
        color: "#C4912C",
        lineWidth: 2,
        priceLineVisible: false,
      });
      emaSeries.setData(
        emaData.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
    }

    if (showBB && bbUpper.length > 0 && bbLower.length > 0) {
      const upperSeries = chart.addSeries(LineSeries, {
        color: "#8B5CF6",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
      });
      upperSeries.setData(
        bbUpper.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
      const lowerSeries = chart.addSeries(LineSeries, {
        color: "#8B5CF6",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
      });
      lowerSeries.setData(
        bbLower.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
    }

    // User Drawings: Horizontal Lines & Trendlines
    const createdPriceLines: IPriceLine[] = [];
    for (const d of drawings) {
      if (d.type === "hline" && typeof d.price === "number") {
        createdPriceLines.push(
          candleSeries.createPriceLine({
            price: d.price,
            color: "#6366F1",
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: true,
            title: "S/R",
          })
        );
      } else if (d.type === "trendline" && d.points && d.points.length === 2) {
        const sorted = [...d.points].sort((a, b) => a.time - b.time);
        if (sorted[0].time !== sorted[1].time) {
          const tlSeries = chart.addSeries(LineSeries, {
            color: "#0EA5E9",
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
          });
          tlSeries.setData(
            sorted.map((p) => ({
              time: p.time as UTCTimestamp,
              value: p.value,
            }))
          );
        }
      }
    }

    // Open Positions: Entry, Stop Loss, Take Profit Price Lines + Candle Markers
    const markers: SeriesMarker<Time>[] = [];
    const lastCandleTime = candles[candles.length - 1]?.time ?? 0;
    for (const pos of positions) {
      const isLong = pos.direction === "long";
      candleSeries.createPriceLine({
        price: Number(pos.entry_price),
        color: "#2B59E6",
        lineWidth: 2,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: `${isLong ? "LONG" : "SHORT"} ENTRY`,
      });
      if (pos.stop_loss) {
        candleSeries.createPriceLine({
          price: Number(pos.stop_loss),
          color: "#D63B3B",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "SL",
        });
      }
      if (pos.take_profit) {
        candleSeries.createPriceLine({
          price: Number(pos.take_profit),
          color: "#128F5A",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "TP",
        });
      }

      const openSec = Math.floor(new Date(pos.opened_at).getTime() / 1000);
      // Snap marker to nearest candle time <= lastCandleTime
      let markerTime = lastCandleTime;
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
      createSeriesMarkers(candleSeries, markers);
    }

    // Handle click for drawing tools
    chart.subscribeClick((param) => {
      const tool = activeToolRef.current;
      if (tool === "cursor" || !param.point || !param.time) return;
      const price = candleSeries.coordinateToPrice(param.point.y);
      if (price === null || !Number.isFinite(price)) return;

      const roundedPrice = Number(price.toFixed(2));
      if (tool === "hline") {
        onAddDrawingRef.current({
          id: `${Date.now()}-${Math.random()}`,
          type: "hline",
          price: roundedPrice,
        });
      } else if (tool === "trendline") {
        const pt = { time: Number(param.time), value: roundedPrice };
        if (!pendingTrendPointRef.current) {
          pendingTrendPointRef.current = pt;
        } else {
          onAddDrawingRef.current({
            id: `${Date.now()}-${Math.random()}`,
            type: "trendline",
            points: [pendingTrendPointRef.current, pt],
          });
          pendingTrendPointRef.current = null;
        }
      }
    });

    chart.timeScale().fitContent();
    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: entry.contentRect.width });
        }
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
    };
  }, [
    candles,
    smaData,
    emaData,
    bbUpper,
    bbLower,
    showSMA,
    showEMA,
    showBB,
    drawings,
    positions,
  ]);

  // Smoothly update the live candle every tick without recreating the chart
  useEffect(() => {
    if (!candleSeriesRef.current || !liveCandle) return;
    candleSeriesRef.current.update({
      time: liveCandle.time as UTCTimestamp,
      open: liveCandle.open,
      high: liveCandle.high,
      low: liveCandle.low,
      close: liveCandle.close,
    });
  }, [liveCandle]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-[440px] ${
        activeTool !== "cursor" ? "cursor-crosshair" : ""
      }`}
    />
  );
}
