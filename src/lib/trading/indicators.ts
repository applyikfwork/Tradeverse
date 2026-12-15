import type { NormalizedCandle } from "@/lib/market-data/adapter";

export type ChartType =
  | "candlestick"
  | "hollow"
  | "bar"
  | "line"
  | "area"
  | "heikin_ashi";

export type IndicatorId =
  | "sma"
  | "ema"
  | "vwap"
  | "psar"
  | "ichimoku"
  | "bb"
  | "keltner"
  | "rsi"
  | "macd"
  | "stoch"
  | "cci"
  | "atr"
  | "vol_ma";

export interface IndicatorConfig {
  id: IndicatorId;
  name: string;
  category: "Trend" | "Momentum" | "Volatility" | "Volume";
  placement: "overlay" | "oscillator";
  period: number;
  color: string;
  visible: boolean;
}

export const DEFAULT_INDICATORS: IndicatorConfig[] = [
  {
    id: "sma",
    name: "SMA (Simple Moving Average)",
    category: "Trend",
    placement: "overlay",
    period: 20,
    color: "#2B59E6",
    visible: true,
  },
  {
    id: "ema",
    name: "EMA (Exponential Moving Average)",
    category: "Trend",
    placement: "overlay",
    period: 20,
    color: "#C4912C",
    visible: false,
  },
  {
    id: "rsi",
    name: "RSI (Relative Strength Index)",
    category: "Momentum",
    placement: "oscillator",
    period: 14,
    color: "#7C3AED",
    visible: false,
  },
];

export const INDICATOR_CATALOG: Omit<IndicatorConfig, "visible">[] = [
  { id: "sma", name: "SMA (Simple Moving Average)", category: "Trend", placement: "overlay", period: 20, color: "#2B59E6" },
  { id: "ema", name: "EMA (Exponential Moving Average)", category: "Trend", placement: "overlay", period: 20, color: "#C4912C" },
  { id: "vwap", name: "VWAP (Volume Weighted Avg Price)", category: "Trend", placement: "overlay", period: 20, color: "#0EA5E9" },
  { id: "psar", name: "Parabolic SAR", category: "Trend", placement: "overlay", period: 2, color: "#EC4899" },
  { id: "ichimoku", name: "Ichimoku Cloud (Tenkan/Kijun)", category: "Trend", placement: "overlay", period: 9, color: "#14B8A6" },
  { id: "bb", name: "Bollinger Bands", category: "Volatility", placement: "overlay", period: 20, color: "#8B5CF6" },
  { id: "keltner", name: "Keltner Channels", category: "Volatility", placement: "overlay", period: 20, color: "#F59E0B" },
  { id: "rsi", name: "RSI (Relative Strength Index)", category: "Momentum", placement: "oscillator", period: 14, color: "#7C3AED" },
  { id: "macd", name: "MACD (12, 26, 9)", category: "Momentum", placement: "oscillator", period: 12, color: "#2B59E6" },
  { id: "stoch", name: "Stochastic Oscillator", category: "Momentum", placement: "oscillator", period: 14, color: "#128F5A" },
  { id: "cci", name: "CCI (Commodity Channel Index)", category: "Momentum", placement: "oscillator", period: 20, color: "#EA580C" },
  { id: "atr", name: "ATR (Average True Range)", category: "Volatility", placement: "oscillator", period: 14, color: "#D63B3B" },
  { id: "vol_ma", name: "Volume Moving Average", category: "Volume", placement: "oscillator", period: 20, color: "#5B667A" },
];

export function toHeikinAshi(candles: NormalizedCandle[]): NormalizedCandle[] {
  if (candles.length === 0) return [];
  const res: NormalizedCandle[] = [];
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = Number(((c.open + c.high + c.low + c.close) / 4).toFixed(2));
    const haOpen =
      i === 0
        ? Number(((c.open + c.close) / 2).toFixed(2))
        : Number(((res[i - 1].open + res[i - 1].close) / 2).toFixed(2));
    const haHigh = Number(Math.max(c.high, haOpen, haClose).toFixed(2));
    const haLow = Number(Math.min(c.low, haOpen, haClose).toFixed(2));
    res.push({
      time: c.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      volume: c.volume,
    });
  }
  return res;
}

export function calcSMA(candles: NormalizedCandle[], period = 20) {
  const out: { time: number; value: number }[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
    out.push({ time: candles[i].time, value: Number((sum / period).toFixed(2)) });
  }
  return out;
}

export function calcEMA(candles: NormalizedCandle[], period = 20) {
  if (candles.length < period) return [];
  const k = 2 / (period + 1);
  let ema = candles.slice(0, period).reduce((s, c) => s + c.close, 0) / period;
  const out = [{ time: candles[period - 1].time, value: Number(ema.toFixed(2)) }];
  for (let i = period; i < candles.length; i++) {
    ema = candles[i].close * k + ema * (1 - k);
    out.push({ time: candles[i].time, value: Number(ema.toFixed(2)) });
  }
  return out;
}

export function calcBollinger(candles: NormalizedCandle[], period = 20, mult = 2) {
  const upper: { time: number; value: number }[] = [];
  const lower: { time: number; value: number }[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const mean = slice.reduce((s, c) => s + c.close, 0) / period;
    const variance = slice.reduce((s, c) => s + (c.close - mean) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    upper.push({ time: candles[i].time, value: Number((mean + mult * std).toFixed(2)) });
    lower.push({ time: candles[i].time, value: Number((mean - mult * std).toFixed(2)) });
  }
  return { upper, lower };
}

export function calcRSI(candles: NormalizedCandle[], period = 14) {
  if (candles.length <= period) return [];
  const out: { time: number; value: number }[] = [];
  for (let i = period; i < candles.length; i++) {
    let gains = 0;
    let losses = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - candles[j - 1].close;
      if (diff >= 0) gains += diff;
      else losses += Math.abs(diff);
    }
    const val = losses === 0 ? 100 : 100 - 100 / (1 + gains / losses);
    out.push({ time: candles[i].time, value: Number(val.toFixed(2)) });
  }
  return out;
}

export function calcMACD(candles: NormalizedCandle[]) {
  const ema12 = calcEMA(candles, 12);
  const ema26 = calcEMA(candles, 26);
  const map12 = new Map(ema12.map((d) => [d.time, d.value]));
  const macdLine = ema26
    .map((d) => {
      const v12 = map12.get(d.time);
      if (v12 == null) return null;
      return { time: d.time, value: Number((v12 - d.value).toFixed(2)) };
    })
    .filter((x): x is { time: number; value: number } => x !== null);
  return macdLine;
}

export function calcATR(candles: NormalizedCandle[], period = 14) {
  if (candles.length <= period) return [];
  const trs: { time: number; tr: number }[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose)
    );
    trs.push({ time: c.time, tr });
  }
  const out: { time: number; value: number }[] = [];
  for (let i = period - 1; i < trs.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += trs[j].tr;
    out.push({ time: trs[i].time, value: Number((sum / period).toFixed(2)) });
  }
  return out;
}

export function calcVWAP(candles: NormalizedCandle[]) {
  let cumPV = 0;
  let cumV = 0;
  const out: { time: number; value: number }[] = [];
  for (const c of candles) {
    if (c.volume == null || c.volume <= 0) continue;
    const typical = (c.high + c.low + c.close) / 3;
    cumPV += typical * c.volume;
    cumV += c.volume;
    if (cumV > 0) {
      out.push({ time: c.time, value: Number((cumPV / cumV).toFixed(2)) });
    }
  }
  return out;
}

export function calcStochastic(candles: NormalizedCandle[], period = 14) {
  const out: { time: number; value: number }[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const high = Math.max(...slice.map((c) => c.high));
    const low = Math.min(...slice.map((c) => c.low));
    const k = high === low ? 50 : ((candles[i].close - low) / (high - low)) * 100;
    out.push({ time: candles[i].time, value: Number(k.toFixed(2)) });
  }
  return out;
}

export function calcCCI(candles: NormalizedCandle[], period = 20) {
  const out: { time: number; value: number }[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const tps = slice.map((c) => (c.high + c.low + c.close) / 3);
    const mean = tps.reduce((s, x) => s + x, 0) / period;
    const meanDev = tps.reduce((s, x) => s + Math.abs(x - mean), 0) / period;
    const val = meanDev === 0 ? 0 : (tps[tps.length - 1] - mean) / (0.015 * meanDev);
    out.push({ time: candles[i].time, value: Number(val.toFixed(2)) });
  }
  return out;
}
