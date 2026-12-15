import { getServerDbClient, hasServiceRoleKey } from "@/lib/supabase/admin";

export interface NormalizedCandle {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
}

export type FeedStatus = "live" | "delayed" | "closed" | "unavailable";

export interface MarketDataResult {
  assetId: string;
  symbol: string;
  name: string;
  providerCode: string;
  providerLabel: string;
  feedStatus: FeedStatus;
  marketStateRaw: string;
  delaySeconds: number;
  currentPrice: number | null;
  dailyOpen: number | null;
  sourcePrice: number | null;
  sourceCurrency: string;
  fxRate: number | null;
  fxTimestamp: string | null;
  conversionMethodology: string | null;
  hasRealVolume: boolean;
  lastValidAt: string | null;
  candles: NormalizedCandle[];
  errorMessage: string | null;
}

const TROY_OZ_TO_GRAMS = 31.1034768;

// Short-lived in-memory cache to respect provider rate limits (8 seconds)
const memoryCache = new Map<
  string,
  { expiresAt: number; payload: MarketDataResult }
>();

function mapTimeframeToYahoo(tf: string): {
  interval: string;
  range: string;
  aggregateMinutes?: number;
} {
  switch (tf) {
    case "1m":
      return { interval: "1m", range: "1d" };
    case "3m":
      return { interval: "1m", range: "1d", aggregateMinutes: 3 };
    case "5m":
      return { interval: "5m", range: "5d" };
    case "15m":
      return { interval: "15m", range: "5d" };
    case "30m":
      return { interval: "30m", range: "1mo" };
    case "1h":
      return { interval: "1h", range: "1mo" };
    case "2h":
      return { interval: "1h", range: "3mo", aggregateMinutes: 120 };
    case "4h":
      return { interval: "1h", range: "3mo", aggregateMinutes: 240 };
    case "1d":
      return { interval: "1d", range: "1y" };
    case "1w":
      return { interval: "1wk", range: "2y" };
    case "1M":
      return { interval: "1mo", range: "5y" };
    default:
      return { interval: "15m", range: "5d" };
  }
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketTime?: number;
        marketState?: string;
        exchangeDataDelayedBy?: number;
        currency?: string;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
    error?: { description?: string };
  };
}

async function fetchYahooChart(
  yahooSymbol: string,
  interval: string,
  range: string
) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    yahooSymbol
  )}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(
    range
  )}&includePrePost=false`;

  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; TradeverseMarketAdapter/1.0)",
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Provider HTTP ${res.status}`);
  }

  const json = (await res.json()) as YahooChartResponse;
  const result = json?.chart?.result?.[0];
  if (!result || !result.meta) {
    throw new Error(
      json?.chart?.error?.description || "Empty market data response"
    );
  }
  return result;
}

function validateAndAggregateCandles(
  timestamps: number[],
  quote: {
    open?: Array<number | null>;
    high?: Array<number | null>;
    low?: Array<number | null>;
    close?: Array<number | null>;
    volume?: Array<number | null>;
  },
  multiplier: number,
  aggregateMinutes?: number
): NormalizedCandle[] {
  const raw: NormalizedCandle[] = [];
  const seen = new Set<number>();

  for (let i = 0; i < timestamps.length; i++) {
    const t = timestamps[i];
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    const v = quote.volume?.[i];

    if (
      !Number.isFinite(t) ||
      o == null ||
      h == null ||
      l == null ||
      c == null ||
      !Number.isFinite(o) ||
      !Number.isFinite(h) ||
      !Number.isFinite(l) ||
      !Number.isFinite(c) ||
      o <= 0 ||
      h <= 0 ||
      l <= 0 ||
      c <= 0
    ) {
      continue;
    }

    const open = Number((o * multiplier).toFixed(2));
    const high = Number((Math.max(h, o, c) * multiplier).toFixed(2));
    const low = Number((Math.min(l, o, c) * multiplier).toFixed(2));
    const close = Number((c * multiplier).toFixed(2));

    if (high < low || seen.has(t)) continue;
    seen.add(t);

    raw.push({
      time: t,
      open,
      high,
      low,
      close,
      volume: v != null && Number.isFinite(v) && v >= 0 ? Number(v) : null,
    });
  }

  raw.sort((a, b) => a.time - b.time);

  if (!aggregateMinutes || raw.length === 0) {
    return raw;
  }

  const bucketSec = aggregateMinutes * 60;
  const buckets = new Map<number, NormalizedCandle>();

  for (const candle of raw) {
    const bucketTime = Math.floor(candle.time / bucketSec) * bucketSec;
    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, { ...candle, time: bucketTime });
    } else {
      existing.high = Math.max(existing.high, candle.high);
      existing.low = Math.min(existing.low, candle.low);
      existing.close = candle.close;
      if (existing.volume != null && candle.volume != null) {
        existing.volume += candle.volume;
      }
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

export async function getVerifiedMarketData(
  assetId: string,
  timeframe: string
): Promise<MarketDataResult> {
  const cacheKey = `${assetId}:${timeframe}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload;
  }

  const db = await getServerDbClient();
  const { data: asset } = await db
    .from("trading_assets")
    .select("*")
    .eq("id", assetId)
    .single();

  if (!asset) {
    throw new Error("Trading asset not found");
  }

  const providerSymbol =
    asset.provider_symbol ||
    (asset.symbol === "XAUINR"
      ? "GC=F"
      : asset.symbol === "XAGINR"
      ? "SI=F"
      : asset.symbol === "NIFTY50"
      ? "^NSEI"
      : asset.symbol === "RELIANCE"
      ? "RELIANCE.NS"
      : "INR=X");

  const { interval, range, aggregateMinutes } = mapTimeframeToYahoo(timeframe);

  try {
    const primary = await fetchYahooChart(providerSymbol, interval, range);
    const meta = primary.meta!;
    const timestamps = primary.timestamp ?? [];
    const quote = primary.indicators?.quote?.[0] ?? {};

    let fxRate: number | null = null;
    let fxTimestamp: string | null = null;
    let multiplier = 1;
    let sourceCurrency = asset.source_currency || meta.currency || "INR";

    if (asset.symbol === "XAUINR" || asset.symbol === "XAGINR") {
      const fx = await fetchYahooChart("INR=X", "1d", "1d");
      const rate = fx.meta?.regularMarketPrice;
      if (!rate || !Number.isFinite(rate) || rate <= 0) {
        throw new Error("Unable to verify live USD/INR exchange rate");
      }
      fxRate = Number(rate.toFixed(4));
      fxTimestamp = fx.meta?.regularMarketTime
        ? new Date(fx.meta.regularMarketTime * 1000).toISOString()
        : new Date().toISOString();
      sourceCurrency = "USD";

      if (asset.symbol === "XAUINR") {
        // USD per troy oz -> INR per 10 grams
        multiplier = (10 / TROY_OZ_TO_GRAMS) * fxRate;
      } else {
        // USD per troy oz -> INR per 1 kg (1000g)
        multiplier = (1000 / TROY_OZ_TO_GRAMS) * fxRate;
      }
    }

    const candles = validateAndAggregateCandles(
      timestamps,
      quote,
      multiplier,
      aggregateMinutes
    );

    if (candles.length === 0) {
      throw new Error("No valid OHLC candles returned by market data provider");
    }

    const rawPrice = meta.regularMarketPrice ?? null;
    const currentPrice =
      rawPrice && Number.isFinite(rawPrice) && rawPrice > 0
        ? Number((rawPrice * multiplier).toFixed(2))
        : candles[candles.length - 1].close;

    const prevCloseRaw = meta.chartPreviousClose ?? meta.previousClose ?? null;
    const dailyOpen =
      prevCloseRaw && Number.isFinite(prevCloseRaw) && prevCloseRaw > 0
        ? Number((prevCloseRaw * multiplier).toFixed(2))
        : candles[0].open;

    const delaySeconds = Number(meta.exchangeDataDelayedBy ?? 0);
    const marketState = String(meta.marketState ?? "REGULAR").toUpperCase();
    const lastValidAt = meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString()
      : new Date().toISOString();

    let feedStatus: FeedStatus = "live";
    if (marketState !== "REGULAR") {
      feedStatus = "closed";
    } else if (delaySeconds > 0) {
      feedStatus = "delayed";
    }

    const hasRealVolume = candles.some((c) => c.volume !== null && c.volume > 0);

    const payload: MarketDataResult = {
      assetId: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      providerCode: "yahoo_finance",
      providerLabel: "Yahoo Finance Market Feed",
      feedStatus,
      marketStateRaw: marketState,
      delaySeconds,
      currentPrice,
      dailyOpen,
      sourcePrice: rawPrice ? Number(rawPrice.toFixed(4)) : null,
      sourceCurrency,
      fxRate,
      fxTimestamp,
      conversionMethodology: asset.conversion_methodology ?? null,
      hasRealVolume,
      lastValidAt,
      candles,
      errorMessage: null,
    };

    memoryCache.set(cacheKey, {
      expiresAt: Date.now() + 8000,
      payload,
    });

    // Persist verified status & price to DB when service role is available
    if (hasServiceRoleKey()) {
      void persistMarketSnapshot(db, asset.id, timeframe, payload);
    }

    return payload;
  } catch (err) {
    // Provider outage: DO NOT fabricate prices. Return last known status from DB.
    const { data: lastStatus } = await db
      .from("market_data_status")
      .select("*")
      .eq("asset_id", asset.id)
      .maybeSingle();

    const { data: cachedCandles } = await db
      .from("market_candles")
      .select("candle_time, open, high, low, close, volume")
      .eq("asset_id", asset.id)
      .eq("timeframe", timeframe)
      .order("candle_time", { ascending: true })
      .limit(200);

    return {
      assetId: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      providerCode: lastStatus?.provider_code ?? "yahoo_finance",
      providerLabel: "Yahoo Finance Market Feed",
      feedStatus: "unavailable",
      marketStateRaw: "UNAVAILABLE",
      delaySeconds: 0,
      currentPrice: lastStatus?.last_price ? Number(lastStatus.last_price) : null,
      dailyOpen: lastStatus?.daily_open ? Number(lastStatus.daily_open) : null,
      sourcePrice: lastStatus?.source_price ? Number(lastStatus.source_price) : null,
      sourceCurrency: asset.source_currency ?? "INR",
      fxRate: lastStatus?.fx_rate ? Number(lastStatus.fx_rate) : null,
      fxTimestamp: lastStatus?.fx_timestamp ?? null,
      conversionMethodology: asset.conversion_methodology ?? null,
      hasRealVolume: Boolean(asset.has_real_volume),
      lastValidAt: lastStatus?.last_valid_at ?? asset.last_feed_at ?? null,
      candles: (cachedCandles ?? []).map((c) => ({
        time: Number(c.candle_time),
        open: Number(c.open),
        high: Number(c.high),
        low: Number(c.low),
        close: Number(c.close),
        volume: c.volume != null ? Number(c.volume) : null,
      })),
      errorMessage:
        err instanceof Error ? err.message : "Live market data unavailable",
    };
  }
}

async function persistMarketSnapshot(
  db: Awaited<ReturnType<typeof getServerDbClient>>,
  assetId: string,
  timeframe: string,
  payload: MarketDataResult
) {
  try {
    if (payload.currentPrice != null) {
      await db
        .from("trading_assets")
        .update({
          current_price: payload.currentPrice,
          daily_open_price: payload.dailyOpen ?? payload.currentPrice,
          last_feed_at: payload.lastValidAt ?? new Date().toISOString(),
          market_status: payload.feedStatus,
          has_real_volume: payload.hasRealVolume,
          updated_at: new Date().toISOString(),
        })
        .eq("id", assetId);

      await db.from("market_data_status").upsert(
        {
          asset_id: assetId,
          provider_code: payload.providerCode,
          feed_status: payload.feedStatus,
          last_price: payload.currentPrice,
          daily_open: payload.dailyOpen,
          source_price: payload.sourcePrice,
          source_currency: payload.sourceCurrency,
          fx_rate: payload.fxRate,
          fx_timestamp: payload.fxTimestamp,
          last_valid_at: payload.lastValidAt,
          delay_seconds: payload.delaySeconds,
          error_message: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "asset_id" }
      );
    }

    const recent = payload.candles.slice(-120);
    if (recent.length > 0) {
      await db.from("market_candles").upsert(
        recent.map((c) => ({
          asset_id: assetId,
          timeframe,
          candle_time: c.time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
          provider_code: payload.providerCode,
        })),
        { onConflict: "asset_id,timeframe,candle_time" }
      );
    }
  } catch {
    // Non-blocking cache persistence
  }
}
