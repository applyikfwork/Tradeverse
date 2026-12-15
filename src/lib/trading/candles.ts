export interface Candle {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
}

const TF_SECONDS: Record<string, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "30m": 1800,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
};

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generatePracticeCandles(
  symbol: string,
  anchorPrice: number,
  timeframe: string,
  count = 120
): Candle[] {
  const step = TF_SECONDS[timeframe] ?? 900;
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedNow = Math.floor(nowSec / step) * step;

  let seed = 0;
  for (let i = 0; i < symbol.length; i++) {
    seed += symbol.charCodeAt(i) * (i + 17);
  }
  seed += step;
  const rand = seededRandom(seed);

  const volScale = anchorPrice * (timeframe === "1d" ? 0.008 : 0.0022);
  const candles: Candle[] = [];

  // Walk backwards from anchorPrice so the final candle aligns with anchorPrice
  let close = anchorPrice;
  const raw: Candle[] = [];

  for (let i = 0; i < count; i++) {
    const t = alignedNow - i * step;
    const drift = (rand() - 0.49) * volScale;
    const open = Math.max(1, close - drift);
    const wickUp = rand() * volScale * 0.65;
    const wickDown = rand() * volScale * 0.65;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.5, Math.min(open, close) - wickDown);

    raw.push({
      time: t,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
    });
    close = open;
  }

  for (let i = raw.length - 1; i >= 0; i--) {
    candles.push(raw[i]);
  }
  return candles;
}

export function computeSMA(candles: Candle[], period = 20) {
  const result: { time: number; value: number }[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += candles[j].close;
    }
    result.push({
      time: candles[i].time,
      value: Number((sum / period).toFixed(2)),
    });
  }
  return result;
}

export function computeEMA(candles: Candle[], period = 20) {
  if (candles.length < period) return [];
  const k = 2 / (period + 1);
  let ema =
    candles.slice(0, period).reduce((s, c) => s + c.close, 0) / period;
  const result: { time: number; value: number }[] = [
    { time: candles[period - 1].time, value: Number(ema.toFixed(2)) },
  ];
  for (let i = period; i < candles.length; i++) {
    ema = candles[i].close * k + ema * (1 - k);
    result.push({ time: candles[i].time, value: Number(ema.toFixed(2)) });
  }
  return result;
}

export function computeRSI(candles: Candle[], period = 14): number | null {
  if (candles.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = candles.length - period; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  if (losses === 0) return 100;
  const rs = gains / losses;
  return Number((100 - 100 / (1 + rs)).toFixed(2));
}

export function computeBollingerBands(
  candles: Candle[],
  period = 20,
  mult = 2
): {
  upper: { time: number; value: number }[];
  lower: { time: number; value: number }[];
} {
  const upper: { time: number; value: number }[] = [];
  const lower: { time: number; value: number }[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const mean = slice.reduce((s, c) => s + c.close, 0) / period;
    const variance =
      slice.reduce((s, c) => s + Math.pow(c.close - mean, 2), 0) / period;
    const std = Math.sqrt(variance);
    upper.push({
      time: candles[i].time,
      value: Number((mean + mult * std).toFixed(2)),
    });
    lower.push({
      time: candles[i].time,
      value: Number((mean - mult * std).toFixed(2)),
    });
  }
  return { upper, lower };
}
