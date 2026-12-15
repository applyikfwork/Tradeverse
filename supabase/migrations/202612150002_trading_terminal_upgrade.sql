-- TRADEVERSE Migration 0007: Additive Trading Terminal Upgrade (Market Data, Drawings, Preferences & Order Lifecycle)
-- Strictly additive: preserves all existing tables, columns, and records.

-- 1. Additive columns on trading_assets
ALTER TABLE public.trading_assets
  ADD COLUMN IF NOT EXISTS provider_symbol TEXT,
  ADD COLUMN IF NOT EXISTS source_currency TEXT DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS conversion_methodology TEXT,
  ADD COLUMN IF NOT EXISTS last_feed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS market_status TEXT DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS has_real_volume BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.trading_assets SET
  provider_symbol = CASE symbol
    WHEN 'XAUINR' THEN 'GC=F'
    WHEN 'XAGINR' THEN 'SI=F'
    WHEN 'NIFTY50' THEN '^NSEI'
    WHEN 'RELIANCE' THEN 'RELIANCE.NS'
    WHEN 'USDINR' THEN 'INR=X'
    ELSE provider_symbol
  END,
  source_currency = CASE symbol
    WHEN 'XAUINR' THEN 'USD'
    WHEN 'XAGINR' THEN 'USD'
    WHEN 'USDINR' THEN 'USD'
    ELSE 'INR'
  END,
  conversion_methodology = CASE symbol
    WHEN 'XAUINR' THEN 'COMEX Gold (GC=F USD/oz) / 31.1034768 * USDINR * 10g'
    WHEN 'XAGINR' THEN 'COMEX Silver (SI=F USD/oz) / 31.1034768 * USDINR * 1000g'
    ELSE 'Direct INR-quoted exchange feed'
  END
WHERE provider_symbol IS NULL;

-- 2. Additive idempotency_key on trading_orders
ALTER TABLE public.trading_orders
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS trigger_price NUMERIC(18, 4),
  ADD COLUMN IF NOT EXISTS spread_inr NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- 3. Market Data Status & Cached Candles
CREATE TABLE IF NOT EXISTS public.market_data_status (
  asset_id UUID PRIMARY KEY REFERENCES public.trading_assets(id) ON DELETE CASCADE,
  provider_code TEXT NOT NULL,
  feed_status TEXT NOT NULL DEFAULT 'unavailable' CHECK (feed_status IN ('live', 'delayed', 'closed', 'unavailable')),
  last_price NUMERIC(18, 4),
  daily_open NUMERIC(18, 4),
  source_price NUMERIC(18, 4),
  source_currency TEXT DEFAULT 'INR',
  fx_rate NUMERIC(18, 6),
  fx_timestamp TIMESTAMPTZ,
  last_valid_at TIMESTAMPTZ,
  delay_seconds INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.market_candles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.trading_assets(id) ON DELETE CASCADE,
  timeframe TEXT NOT NULL,
  candle_time BIGINT NOT NULL, -- Unix seconds
  open NUMERIC(18, 4) NOT NULL,
  high NUMERIC(18, 4) NOT NULL,
  low NUMERIC(18, 4) NOT NULL,
  close NUMERIC(18, 4) NOT NULL,
  volume NUMERIC(20, 4),
  provider_code TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(asset_id, timeframe, candle_time)
);

CREATE INDEX IF NOT EXISTS idx_market_candles_lookup
  ON public.market_candles(asset_id, timeframe, candle_time DESC);

-- 4. User Chart Preferences, Private Drawings & Indicator Layouts
CREATE TABLE IF NOT EXISTS public.user_chart_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_asset_id UUID REFERENCES public.trading_assets(id),
  preferred_timeframe TEXT NOT NULL DEFAULT '15m',
  chart_type TEXT NOT NULL DEFAULT 'candlestick' CHECK (chart_type IN ('candlestick', 'hollow', 'bar', 'line', 'area', 'heikin_ashi')),
  show_volume BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_chart_drawings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.trading_assets(id) ON DELETE CASCADE,
  drawing_type TEXT NOT NULL,
  points JSONB NOT NULL DEFAULT '[]'::JSONB,
  style JSONB NOT NULL DEFAULT '{"color":"#2B59E6","lineWidth":2,"lineStyle":"solid"}'::JSONB,
  label TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_chart_drawings_lookup
  ON public.user_chart_drawings(user_id, asset_id);

CREATE TABLE IF NOT EXISTS public.user_indicator_layouts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  indicators JSONB NOT NULL DEFAULT '[]'::JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Auditable Order Events
CREATE TABLE IF NOT EXISTS public.trading_order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.trading_orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trading_order_events_order
  ON public.trading_order_events(order_id, created_at DESC);

-- 6. RLS Policies (Private drawings/preferences, read-only market data)
ALTER TABLE public.market_data_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_candles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_chart_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_chart_drawings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_indicator_layouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_order_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads market data status"
  ON public.market_data_status FOR SELECT USING (TRUE);

CREATE POLICY "Anyone reads market candles"
  ON public.market_candles FOR SELECT USING (TRUE);

CREATE POLICY "Owner manages chart preferences"
  ON public.user_chart_preferences FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Owner manages private chart drawings"
  ON public.user_chart_drawings FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Owner manages indicator layouts"
  ON public.user_indicator_layouts FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Owner reads order events"
  ON public.trading_order_events FOR SELECT USING (auth.uid() = user_id);

-- 7. Server-side Virtual Order Engine Enhancements
-- Supports Market (instant at verified price) AND Pending Limit/Stop orders, with idempotency.
CREATE OR REPLACE FUNCTION public.place_virtual_order_v2(
  p_user_id UUID,
  p_asset_id UUID,
  p_side TEXT,
  p_order_type TEXT,
  p_amount_inr NUMERIC,
  p_verified_price NUMERIC,
  p_requested_price NUMERIC DEFAULT NULL,
  p_stop_loss NUMERIC DEFAULT NULL,
  p_take_profit NUMERIC DEFAULT NULL,
  p_trading_mode TEXT DEFAULT 'live_sim',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_asset public.trading_assets%ROWTYPE;
  v_existing public.trading_orders%ROWTYPE;
  v_fee_inr NUMERIC(18, 2);
  v_spread_inr NUMERIC(18, 2);
  v_exec_price NUMERIC(18, 4);
  v_quantity NUMERIC(18, 6);
  v_order_id UUID;
  v_pos_id UUID;
  v_exec_id UUID;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.trading_orders WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('order_id', v_existing.id, 'status', v_existing.status, 'duplicate', TRUE);
    END IF;
  END IF;

  SELECT * INTO v_asset FROM public.trading_assets WHERE id = p_asset_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trading asset not found or inactive';
  END IF;

  IF p_verified_price IS NULL OR p_verified_price <= 0 THEN
    RAISE EXCEPTION 'Verified market price is unavailable';
  END IF;

  IF p_amount_inr < v_asset.min_order_inr THEN
    RAISE EXCEPTION 'Minimum order amount is ₹%', v_asset.min_order_inr;
  END IF;

  IF p_order_type IN ('limit', 'stop') AND (p_requested_price IS NULL OR p_requested_price <= 0) THEN
    RAISE EXCEPTION 'Limit/Stop price is required for pending orders';
  END IF;

  v_fee_inr := ROUND(p_amount_inr * (v_asset.fee_bps / 10000.0), 2);
  v_spread_inr := ROUND(p_amount_inr * (v_asset.spread_bps / 20000.0), 2);

  -- Reserve margin from central wallet (atomic & concurrency-safe)
  PERFORM public.apply_wallet_transaction(
    p_user_id,
    'trading_allocation',
    p_amount_inr,
    'debit',
    'Margin reserved for ' || upper(p_order_type) || ' ' || upper(p_side) || ' ' || v_asset.symbol,
    'trading_asset',
    v_asset.id,
    CASE WHEN p_idempotency_key IS NOT NULL THEN 'margin_' || p_idempotency_key ELSE NULL END,
    'trading_margin'
  );

  IF p_order_type IN ('limit', 'stop') THEN
    -- Create pending order (margin reserved; fee charged upon fill)
    INSERT INTO public.trading_orders (
      user_id, asset_id, side, order_type, amount_inr, requested_price, trigger_price,
      stop_loss, take_profit, fee_inr, spread_inr, status, trading_mode, idempotency_key
    ) VALUES (
      p_user_id, v_asset.id, p_side, p_order_type, p_amount_inr, p_requested_price, p_requested_price,
      p_stop_loss, p_take_profit, v_fee_inr, v_spread_inr, 'pending', p_trading_mode, p_idempotency_key
    ) RETURNING id INTO v_order_id;

    INSERT INTO public.trading_order_events (order_id, user_id, event_type, details)
    VALUES (v_order_id, p_user_id, 'pending_created', jsonb_build_object('trigger_price', p_requested_price, 'side', p_side));

    RETURN jsonb_build_object('order_id', v_order_id, 'status', 'pending');
  END IF;

  -- Market Order: charge fee and execute at verified price + spread
  IF v_fee_inr > 0 THEN
    PERFORM public.apply_wallet_transaction(
      p_user_id,
      'trading_fee',
      v_fee_inr,
      'debit',
      'Virtual execution fee for ' || v_asset.symbol,
      'trading_asset',
      v_asset.id,
      CASE WHEN p_idempotency_key IS NOT NULL THEN 'fee_' || p_idempotency_key ELSE NULL END,
      'system_clearing'
    );
  END IF;

  IF p_side = 'buy' THEN
    v_exec_price := ROUND(p_verified_price * (1 + (v_asset.spread_bps / 20000.0)), 4);
  ELSE
    v_exec_price := ROUND(p_verified_price * (1 - (v_asset.spread_bps / 20000.0)), 4);
  END IF;

  v_quantity := ROUND(p_amount_inr / v_exec_price, 6);

  INSERT INTO public.trading_orders (
    user_id, asset_id, side, order_type, amount_inr, requested_price, executed_price,
    stop_loss, take_profit, fee_inr, spread_inr, status, trading_mode, idempotency_key, filled_at
  ) VALUES (
    p_user_id, v_asset.id, p_side, 'market', p_amount_inr, p_verified_price, v_exec_price,
    p_stop_loss, p_take_profit, v_fee_inr, v_spread_inr, 'filled', p_trading_mode, p_idempotency_key, NOW()
  ) RETURNING id INTO v_order_id;

  INSERT INTO public.trading_positions (
    user_id, asset_id, order_id, direction, quantity, margin_inr, entry_price,
    stop_loss, take_profit, fee_paid, status
  ) VALUES (
    p_user_id, v_asset.id, v_order_id,
    CASE WHEN p_side = 'buy' THEN 'long' ELSE 'short' END,
    v_quantity, p_amount_inr, v_exec_price, p_stop_loss, p_take_profit, v_fee_inr, 'open'
  ) RETURNING id INTO v_pos_id;

  INSERT INTO public.trade_executions (order_id, position_id, user_id, execution_type, price, quantity, fee_inr)
  VALUES (v_order_id, v_pos_id, p_user_id, 'open', v_exec_price, v_quantity, v_fee_inr)
  RETURNING id INTO v_exec_id;

  IF v_fee_inr > 0 THEN
    INSERT INTO public.trading_fees (user_id, execution_id, amount_inr) VALUES (p_user_id, v_exec_id, v_fee_inr);
  END IF;

  UPDATE public.trading_accounts
  SET used_margin = used_margin + p_amount_inr, updated_at = NOW()
  WHERE user_id = p_user_id;

  INSERT INTO public.trading_journals (user_id, position_id) VALUES (p_user_id, v_pos_id);

  INSERT INTO public.trading_order_events (order_id, user_id, event_type, details)
  VALUES (v_order_id, p_user_id, 'filled', jsonb_build_object('executed_price', v_exec_price, 'position_id', v_pos_id));

  RETURN jsonb_build_object('order_id', v_order_id, 'position_id', v_pos_id, 'status', 'filled', 'executed_price', v_exec_price);
END;
$$;

-- Cancel a pending limit/stop order and refund reserved margin
CREATE OR REPLACE FUNCTION public.cancel_pending_order(
  p_user_id UUID,
  p_order_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.trading_orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order
  FROM public.trading_orders
  WHERE id = p_order_id AND user_id = p_user_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending order not found';
  END IF;

  UPDATE public.trading_orders
  SET status = 'cancelled', notes = 'Cancelled by user'
  WHERE id = v_order.id;

  PERFORM public.apply_wallet_transaction(
    p_user_id,
    'trading_allocation',
    v_order.amount_inr,
    'credit',
    'Refunded margin for cancelled pending order',
    'trading_order',
    v_order.id,
    'cancel_ord_' || v_order.id::TEXT,
    'trading_margin'
  );

  INSERT INTO public.trading_order_events (order_id, user_id, event_type, details)
  VALUES (v_order.id, p_user_id, 'cancelled', jsonb_build_object('refunded_inr', v_order.amount_inr));
END;
$$;

-- Update Stop Loss / Take Profit on an open position
CREATE OR REPLACE FUNCTION public.update_position_sl_tp(
  p_user_id UUID,
  p_position_id UUID,
  p_stop_loss NUMERIC DEFAULT NULL,
  p_take_profit NUMERIC DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pos public.trading_positions%ROWTYPE;
BEGIN
  SELECT * INTO v_pos
  FROM public.trading_positions
  WHERE id = p_position_id AND user_id = p_user_id AND status = 'open'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Open position not found';
  END IF;

  UPDATE public.trading_positions
  SET stop_loss = p_stop_loss, take_profit = p_take_profit
  WHERE id = v_pos.id;
END;
$$;
