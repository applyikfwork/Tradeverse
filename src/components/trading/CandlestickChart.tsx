"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  ColorType,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "@/lib/trading/candles";

export function CandlestickChart({
  candles,
  smaData,
  emaData,
  showSMA,
  showEMA,
}: {
  candles: Candle[];
  smaData: { time: number; value: number }[];
  emaData: { time: number; value: number }[];
  showSMA: boolean;
  showEMA: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "#FFFFFF" },
        textColor: "#687386",
        fontFamily: "var(--font-jetbrains-mono), monospace",
      },
      grid: {
        vertLines: { color: "#F1F4F9" },
        horzLines: { color: "#F1F4F9" },
      },
      width: el.clientWidth,
      height: 400,
      rightPriceScale: {
        borderColor: "#E6EAF0",
      },
      timeScale: {
        borderColor: "#E6EAF0",
        timeVisible: true,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#159B62",
      downColor: "#DC4848",
      borderVisible: false,
      wickUpColor: "#159B62",
      wickDownColor: "#DC4848",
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
        color: "#315FE8",
        lineWidth: 2,
      });
      smaSeries.setData(
        smaData.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
    }

    if (showEMA && emaData.length > 0) {
      const emaSeries = chart.addSeries(LineSeries, {
        color: "#C99B36",
        lineWidth: 2,
      });
      emaSeries.setData(
        emaData.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
    }

    chart.timeScale().fitContent();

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
    };
  }, [candles, smaData, emaData, showSMA, showEMA]);

  return <div ref={containerRef} className="w-full h-[400px]" />;
}
