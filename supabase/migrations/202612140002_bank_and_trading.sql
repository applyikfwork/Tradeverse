-- TRADEVERSE Migration 0002: Tradeverse Bank & Simulated Trading Engine

-- 1. Tradeverse Bank Tables
CREATE TABLE public.bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_number TEXT UNIQUE NOT NULL,
  savings_balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (savings_balance >= 0),
  emergency_reserve NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (emergency_reserve >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.loan_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  min_amount NUMERIC(18, 2) NOT NULL,
  max_amount NUMERIC(18, 2) NOT NULL,
  annual_interest_rate NUMERIC(5, 2) NOT NULL,
  duration_days INTEGER NOT NULL,
  installment_count INTEGER NOT NULL DEFAULT 4,
  min_eligibility_score INTEGER NOT NULL DEFAULT 60,
  min_credit_score INTEGER NOT NULL DEFAULT 0,
  min_lessons_completed INTEGER NOT NULL DEFAULT 2,
  tier_level INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.loan_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  loan_product_id UUID NOT NULL REFERENCES public.loan_products(id),
  requested_amount NUMERIC(18, 2) NOT NULL CHECK (requested_amount > 0),
  eligibility_score INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'disbursed')),
  decision_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_id UUID UNIQUE NOT NULL REFERENCES public.loan_applications(id),
  loan_product_id UUID NOT NULL REFERENCES public.loan_products(id),
  principal_amount NUMERIC(18, 2) NOT NULL,
  interest_rate NUMERIC(5, 2) NOT NULL,
  total_interest NUMERIC(18, 2) NOT NULL,
  total_repayable NUMERIC(18, 2) NOT NULL,
  amount_repaid NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  outstanding_balance NUMERIC(18, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'defaulted')),
  disbursed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_date TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ
);

CREATE INDEX idx_loans_user_status ON public.loans(user_id, status);

CREATE TABLE public.loan_installments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  installment_number INTEGER NOT NULL,
  principal_component NUMERIC(18, 2) NOT NULL,
  interest_component NUMERIC(18, 2) NOT NULL,
  total_due NUMERIC(18, 2) NOT NULL,
  amount_paid NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  due_date TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue')),
  paid_at TIMESTAMPTZ
);

CREATE TABLE public.loan_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  installment_id UUID REFERENCES public.loan_installments(id),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  ledger_transaction_id UUID REFERENCES public.ledger_transactions(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.credit_scores (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 1000),
  category TEXT NOT NULL DEFAULT 'Not Established',
  on_time_payments INTEGER NOT NULL DEFAULT 0,
  late_payments INTEGER NOT NULL DEFAULT 0,
  defaults_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.credit_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  previous_score INTEGER NOT NULL,
  new_score INTEGER NOT NULL,
  change_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Trading Engine Tables
CREATE TABLE public.trading_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  allocated_balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (allocated_balance >= 0),
  used_margin NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (used_margin >= 0),
  realized_pnl NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.market_data_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  is_simulated BOOLEAN NOT NULL DEFAULT TRUE,
  disclaimer TEXT NOT NULL DEFAULT 'Simulated practice market data'
);

CREATE TABLE public.trading_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  asset_class TEXT NOT NULL CHECK (asset_class IN ('commodity', 'forex', 'index', 'equity', 'crypto_sim')),
  quote_currency TEXT NOT NULL DEFAULT 'INR' CHECK (quote_currency = 'INR'),
  current_price NUMERIC(18, 4) NOT NULL,
  daily_open_price NUMERIC(18, 4) NOT NULL,
  spread_bps NUMERIC(8, 2) NOT NULL DEFAULT 5.00,
  fee_bps NUMERIC(8, 2) NOT NULL DEFAULT 4.00,
  min_order_inr NUMERIC(18, 2) NOT NULL DEFAULT 500.00,
  max_leverage NUMERIC(6, 2) NOT NULL DEFAULT 5.00,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  data_source_id UUID REFERENCES public.market_data_sources(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.trading_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.trading_assets(id),
  side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
  order_type TEXT NOT NULL CHECK (order_type IN ('market', 'limit', 'stop')),
  amount_inr NUMERIC(18, 2) NOT NULL CHECK (amount_inr > 0),
  requested_price NUMERIC(18, 4),
  executed_price NUMERIC(18, 4),
  stop_loss NUMERIC(18, 4),
  take_profit NUMERIC(18, 4),
  fee_inr NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'filled', 'cancelled', 'rejected')),
  trading_mode TEXT NOT NULL DEFAULT 'live_sim' CHECK (trading_mode IN ('live_sim', 'historical_replay', 'guided_practice', 'advanced')),
  competition_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  filled_at TIMESTAMPTZ
);

CREATE TABLE public.trading_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.trading_assets(id),
  order_id UUID REFERENCES public.trading_orders(id),
  direction TEXT NOT NULL CHECK (direction IN ('long', 'short')),
  quantity NUMERIC(18, 6) NOT NULL,
  margin_inr NUMERIC(18, 2) NOT NULL,
  entry_price NUMERIC(18, 4) NOT NULL,
  exit_price NUMERIC(18, 4),
  stop_loss NUMERIC(18, 4),
  take_profit NUMERIC(18, 4),
  realized_pnl NUMERIC(18, 2),
  fee_paid NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

CREATE INDEX idx_positions_user_status ON public.trading_positions(user_id, status);

CREATE TABLE public.trade_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.trading_orders(id) ON DELETE CASCADE,
  position_id UUID NOT NULL REFERENCES public.trading_positions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  execution_type TEXT NOT NULL CHECK (execution_type IN ('open', 'close', 'stop_loss', 'take_profit')),
  price NUMERIC(18, 4) NOT NULL,
  quantity NUMERIC(18, 6) NOT NULL,
  fee_inr NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  slippage_bps NUMERIC(8, 2) NOT NULL DEFAULT 1.00,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.trading_fees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  execution_id UUID NOT NULL REFERENCES public.trade_executions(id) ON DELETE CASCADE,
  amount_inr NUMERIC(18, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.trading_journals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  position_id UUID UNIQUE NOT NULL REFERENCES public.trading_positions(id) ON DELETE CASCADE,
  entry_reasoning TEXT DEFAULT '',
  exit_reasoning TEXT DEFAULT '',
  strategy TEXT DEFAULT '',
  emotional_state TEXT DEFAULT 'calm',
  mistakes TEXT DEFAULT '',
  lessons_learned TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.trading_analytics (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_trades INTEGER NOT NULL DEFAULT 0,
  winning_trades INTEGER NOT NULL DEFAULT 0,
  losing_trades INTEGER NOT NULL DEFAULT 0,
  gross_profit NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  gross_loss NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  net_pnl NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  max_drawdown NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.watchlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.trading_assets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, asset_id)
);

CREATE TABLE public.historical_market_data_references (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.trading_assets(id) ON DELETE CASCADE,
  scenario_name TEXT NOT NULL,
  timeframe TEXT NOT NULL DEFAULT '15m',
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  candle_seed INTEGER NOT NULL DEFAULT 42
);
