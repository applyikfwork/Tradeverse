-- TRADEVERSE Migration 0001: Foundation, Auth, Profiles, Central Wallet & Double-Entry Ledger
-- Non-negotiable rules: Country locked to India, Currency locked to INR, Starting balance â‚¹0.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function for updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Profiles & User Settings
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  banner_url TEXT,
  bio TEXT DEFAULT '',
  country TEXT NOT NULL DEFAULT 'India' CHECK (country = 'India'),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  experience_level TEXT NOT NULL DEFAULT 'beginner' CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
  market_interests TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'restricted', 'suspended', 'banned', 'deletion_requested')),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  username_changes_count INTEGER NOT NULL DEFAULT 0,
  social_links JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  privacy_show_psychology BOOLEAN NOT NULL DEFAULT FALSE,
  privacy_show_trades BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_show_empire BOOLEAN NOT NULL DEFAULT TRUE,
  compact_tables BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Admin RBAC
CREATE TYPE public.admin_role_type AS ENUM (
  'super_admin',
  'finance_admin',
  'content_admin',
  'community_moderator',
  'support_admin',
  'analytics_viewer'
);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.admin_role_type NOT NULL,
  assigned_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role)
);

CREATE TABLE public.admin_permissions (
  role public.admin_role_type NOT NULL,
  permission TEXT NOT NULL,
  PRIMARY KEY (role, permission)
);

-- Helper to check admin role safely (SECURITY DEFINER avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.has_admin_role(check_user_id UUID, allowed_roles public.admin_role_type[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = check_user_id AND role = ANY(allowed_roles)
  );
$$;

-- 3. Central Wallet & Double-Entry Ledger
CREATE TABLE public.wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  available_balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (available_balance >= 0),
  reserved_balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (reserved_balance >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_wallets_updated_at
  BEFORE UPDATE ON public.wallets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.wallet_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_code TEXT NOT NULL CHECK (account_code IN ('cash_available', 'cash_reserved', 'trading_margin', 'loan_liability', 'empire_equity', 'system_clearing')),
  balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(wallet_id, account_code)
);

CREATE TYPE public.ledger_tx_type AS ENUM (
  'virtual_loan_disbursement',
  'trading_profit',
  'trading_loss',
  'trading_fee',
  'trading_allocation',
  'loan_repayment',
  'loan_interest',
  'property_purchase',
  'property_sale',
  'business_purchase',
  'business_operating_expense',
  'business_income',
  'marketplace_purchase',
  'mission_reward',
  'achievement_reward',
  'administrative_adjustment'
);

CREATE TABLE public.ledger_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tx_type public.ledger_tx_type NOT NULL,
  amount NUMERIC(18, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  previous_balance NUMERIC(18, 2) NOT NULL,
  resulting_balance NUMERIC(18, 2) NOT NULL,
  related_entity_type TEXT,
  related_entity_id UUID,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'reversed')),
  description TEXT NOT NULL,
  idempotency_key TEXT UNIQUE,
  is_simulation BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ledger_tx_user_created ON public.ledger_transactions(user_id, created_at DESC);

CREATE TABLE public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.ledger_transactions(id) ON DELETE CASCADE,
  wallet_account_id UUID NOT NULL REFERENCES public.wallet_accounts(id) ON DELETE CASCADE,
  entry_side TEXT NOT NULL CHECK (entry_side IN ('debit', 'credit')),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.transaction_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.ledger_transactions(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Progression, XP, Reputation, Titles, Journey & Notifications
CREATE TABLE public.player_xp (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_xp INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  current_level INTEGER NOT NULL DEFAULT 1 CHECK (current_level >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.player_reputation (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  reputation_score INTEGER NOT NULL DEFAULT 0,
  current_title TEXT NOT NULL DEFAULT 'Newcomer',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.player_titles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  source TEXT NOT NULL,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, title)
);

CREATE TABLE public.financial_journey_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_journey_user_created ON public.financial_journey_events(user_id, created_at DESC);

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_url TEXT,
  dedup_key TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, dedup_key)
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

CREATE TABLE public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  social_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  trading_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  bank_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  missions_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  news_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Atomic Double-Entry Wallet Transaction Helper (Server-side only)
CREATE OR REPLACE FUNCTION public.apply_wallet_transaction(
  p_user_id UUID,
  p_tx_type public.ledger_tx_type,
  p_amount NUMERIC,
  p_direction TEXT, -- 'credit' or 'debit' on cash_available
  p_description TEXT,
  p_related_type TEXT DEFAULT NULL,
  p_related_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_counter_account TEXT DEFAULT 'system_clearing',
  p_actor_id UUID DEFAULT NULL,
  p_audit_meta JSONB DEFAULT '{}'::JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet public.wallets%ROWTYPE;
  v_cash_acct_id UUID;
  v_counter_acct_id UUID;
  v_prev_bal NUMERIC(18, 2);
  v_new_bal NUMERIC(18, 2);
  v_tx_id UUID;
  v_existing_tx_id UUID;
BEGIN
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Transaction amount must be positive';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_existing_tx_id
    FROM public.ledger_transactions
    WHERE idempotency_key = p_idempotency_key;
    IF v_existing_tx_id IS NOT NULL THEN
      RETURN v_existing_tx_id;
    END IF;
  END IF;

  -- Lock wallet row for concurrency safety
  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found for user %', p_user_id;
  END IF;

  v_prev_bal := v_wallet.available_balance;

  IF p_direction = 'credit' THEN
    v_new_bal := v_prev_bal + p_amount;
  ELSIF p_direction = 'debit' THEN
    IF v_prev_bal < p_amount THEN
      RAISE EXCEPTION 'Insufficient virtual INR balance (available: %, required: %)', v_prev_bal, p_amount;
    END IF;
    v_new_bal := v_prev_bal - p_amount;
  ELSE
    RAISE EXCEPTION 'Invalid direction: %', p_direction;
  END IF;

  UPDATE public.wallets
  SET available_balance = v_new_bal
  WHERE id = v_wallet.id;

  SELECT id INTO v_cash_acct_id
  FROM public.wallet_accounts
  WHERE wallet_id = v_wallet.id AND account_code = 'cash_available';

  SELECT id INTO v_counter_acct_id
  FROM public.wallet_accounts
  WHERE wallet_id = v_wallet.id AND account_code = p_counter_account;

  IF v_counter_acct_id IS NULL THEN
    INSERT INTO public.wallet_accounts (wallet_id, user_id, account_code, balance)
    VALUES (v_wallet.id, p_user_id, p_counter_account, 0.00)
    RETURNING id INTO v_counter_acct_id;
  END IF;

  INSERT INTO public.ledger_transactions (
    user_id, tx_type, amount, currency, previous_balance, resulting_balance,
    related_entity_type, related_entity_id, status, description, idempotency_key, is_simulation
  ) VALUES (
    p_user_id, p_tx_type, p_amount, 'INR', v_prev_bal, v_new_bal,
    p_related_type, p_related_id, 'completed', p_description, p_idempotency_key, TRUE
  ) RETURNING id INTO v_tx_id;

  -- Double-entry postings
  IF p_direction = 'credit' THEN
    UPDATE public.wallet_accounts SET balance = balance + p_amount WHERE id = v_cash_acct_id;
    UPDATE public.wallet_accounts SET balance = balance - p_amount WHERE id = v_counter_acct_id;
    INSERT INTO public.ledger_entries (transaction_id, wallet_account_id, entry_side, amount)
    VALUES
      (v_tx_id, v_cash_acct_id, 'debit', p_amount),
      (v_tx_id, v_counter_acct_id, 'credit', p_amount);
  ELSE
    UPDATE public.wallet_accounts SET balance = balance - p_amount WHERE id = v_cash_acct_id;
    UPDATE public.wallet_accounts SET balance = balance + p_amount WHERE id = v_counter_acct_id;
    INSERT INTO public.ledger_entries (transaction_id, wallet_account_id, entry_side, amount)
    VALUES
      (v_tx_id, v_counter_acct_id, 'debit', p_amount),
      (v_tx_id, v_cash_acct_id, 'credit', p_amount);
  END IF;

  INSERT INTO public.transaction_audit (transaction_id, actor_id, action, metadata)
  VALUES (v_tx_id, COALESCE(p_actor_id, p_user_id), p_tx_type::TEXT, p_audit_meta);

  RETURN v_tx_id;
END;
$$;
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
-- TRADEVERSE Migration 0003: Financial Academy, Missions, Achievements & Virtual Empire

-- 1. Financial Academy
CREATE TABLE public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  explanation TEXT NOT NULL,
  examples TEXT NOT NULL DEFAULT '',
  chart_pattern TEXT,
  xp_reward INTEGER NOT NULL DEFAULT 50,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  passing_score INTEGER NOT NULL DEFAULT 70,
  xp_reward INTEGER NOT NULL DEFAULT 75,
  is_bank_assessment BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  options JSONB NOT NULL, -- Array of strings
  correct_option_index INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE public.lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

CREATE TABLE public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  passed BOOLEAN NOT NULL,
  answers JSONB NOT NULL DEFAULT '[]'::JSONB,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Missions & Rewards
CREATE TABLE public.missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  mission_type TEXT NOT NULL CHECK (mission_type IN ('daily', 'weekly', 'beginner', 'trading', 'banking', 'empire', 'social', 'seasonal')),
  requirement_type TEXT NOT NULL,
  requirement_target INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 100,
  inr_reward NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  badge_reward TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.mission_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mission_id UUID NOT NULL REFERENCES public.missions(id) ON DELETE CASCADE,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  claimed BOOLEAN NOT NULL DEFAULT FALSE,
  claimed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, mission_id)
);

CREATE TABLE public.rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_type TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id UUID,
  xp_amount INTEGER NOT NULL DEFAULT 0,
  inr_amount NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Achievements
CREATE TABLE public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  icon_name TEXT NOT NULL DEFAULT 'award',
  xp_reward INTEGER NOT NULL DEFAULT 100,
  reputation_reward INTEGER NOT NULL DEFAULT 25,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.player_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, achievement_id)
);

-- 4. Empire, Properties, Businesses & Marketplace
CREATE TABLE public.asset_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  catalog_type TEXT NOT NULL CHECK (catalog_type IN ('property', 'business_template', 'vehicle', 'office_upgrade', 'trading_equipment', 'furniture', 'cosmetic')),
  category TEXT NOT NULL,
  purchase_price NUMERIC(18, 2) NOT NULL CHECK (purchase_price > 0),
  daily_income NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  daily_expense NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  min_level INTEGER NOT NULL DEFAULT 1,
  min_credit_score INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.player_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  catalog_id UUID NOT NULL REFERENCES public.asset_catalog(id),
  purchase_price NUMERIC(18, 2) NOT NULL,
  current_valuation NUMERIC(18, 2) NOT NULL,
  upgrade_level INTEGER NOT NULL DEFAULT 1,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  catalog_id UUID NOT NULL REFERENCES public.asset_catalog(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  purchase_price NUMERIC(18, 2) NOT NULL,
  current_valuation NUMERIC(18, 2) NOT NULL,
  upgrade_level INTEGER NOT NULL DEFAULT 1,
  maintenance_cost NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  income_potential NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  catalog_id UUID NOT NULL REFERENCES public.asset_catalog(id),
  name TEXT NOT NULL,
  business_type TEXT NOT NULL,
  purchase_cost NUMERIC(18, 2) NOT NULL,
  operating_cost NUMERIC(18, 2) NOT NULL,
  base_revenue NUMERIC(18, 2) NOT NULL,
  upgrade_level INTEGER NOT NULL DEFAULT 1,
  employee_capacity INTEGER NOT NULL DEFAULT 3,
  reputation_score INTEGER NOT NULL DEFAULT 50,
  last_cycle_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.business_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tx_kind TEXT NOT NULL CHECK (tx_kind IN ('revenue', 'operating_expense', 'upgrade')),
  amount NUMERIC(18, 2) NOT NULL,
  ledger_transaction_id UUID REFERENCES public.ledger_transactions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.business_upgrades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  upgrade_level INTEGER NOT NULL,
  cost_inr NUMERIC(18, 2) NOT NULL,
  upgraded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.marketplace_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  catalog_id UUID NOT NULL REFERENCES public.asset_catalog(id),
  amount_inr NUMERIC(18, 2) NOT NULL,
  ledger_transaction_id UUID REFERENCES public.ledger_transactions(id),
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- TRADEVERSE Migration 0004: Social Hub, Competitions, Admin, RLS & Atomic RPCs

-- 1. Social Hub
CREATE TABLE public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('general', 'market_discussion', 'trading_journal', 'achievement', 'question')),
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  likes_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_posts_created ON public.posts(created_at DESC) WHERE NOT is_hidden;

CREATE TABLE public.post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_comment_id UUID REFERENCES public.post_comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1000),
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.post_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reaction_type TEXT NOT NULL DEFAULT 'like' CHECK (reaction_type IN ('like', 'insightful', 'bullish', 'celebrate')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(post_id, user_id, reaction_type)
);

CREATE TABLE public.post_saves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(post_id, user_id)
);

CREATE TABLE public.follows (
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE TABLE public.clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.club_members (
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'moderator', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (club_id, user_id)
);

CREATE TABLE public.club_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.player_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'comment', 'profile')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'actioned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.content_moderation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_id UUID NOT NULL REFERENCES public.profiles(id),
  target_user_id UUID REFERENCES public.profiles(id),
  report_id UUID REFERENCES public.player_reports(id),
  action TEXT NOT NULL,
  notes TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. News, Events, Shared Analysis & Competitions
CREATE TABLE public.news_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  news_type TEXT NOT NULL CHECK (news_type IN ('empire_news', 'market_news', 'platform_announcement', 'player_spotlight', 'global_event')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  is_fictional BOOLEAN NOT NULL DEFAULT TRUE,
  source_label TEXT NOT NULL DEFAULT 'Tradeverse Simulation Desk',
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.game_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.market_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  scenario_description TEXT NOT NULL,
  is_fictional BOOLEAN NOT NULL DEFAULT TRUE,
  source_label TEXT NOT NULL DEFAULT 'Simulated Scenario',
  learning_outcome TEXT NOT NULL,
  impact_direction TEXT NOT NULL DEFAULT 'volatile',
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.player_spotlights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  headline TEXT NOT NULL,
  summary TEXT NOT NULL,
  featured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.shared_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_symbol TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('bullish', 'bearish')),
  timeframe TEXT NOT NULL,
  entry_zone TEXT NOT NULL,
  stop_loss TEXT NOT NULL,
  target TEXT NOT NULL,
  explanation TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW() -- Immutable record
);

CREATE TABLE public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('upcoming', 'active', 'archived'))
);

CREATE TABLE public.competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID REFERENCES public.seasons(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  competition_type TEXT NOT NULL,
  asset_symbol TEXT DEFAULT 'XAUINR',
  starting_capital_inr NUMERIC(18, 2) NOT NULL DEFAULT 100000.00,
  ranking_metric TEXT NOT NULL DEFAULT 'risk_adjusted_return',
  rewards_summary TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('upcoming', 'active', 'completed'))
);

CREATE TABLE public.competition_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  score NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(competition_id, user_id)
);

CREATE TABLE public.competition_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  final_rank INTEGER NOT NULL,
  final_score NUMERIC(18, 4) NOT NULL,
  reward_granted TEXT
);

CREATE TABLE public.leaderboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_type TEXT NOT NULL,
  period TEXT NOT NULL CHECK (period IN ('weekly', 'monthly', 'all_time')),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  metric_value NUMERIC(18, 2) NOT NULL,
  rank INTEGER NOT NULL,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.hall_of_fame (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID REFERENCES public.seasons(id),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  award_title TEXT NOT NULL,
  notes TEXT NOT NULL,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Administration & Configuration
CREATE TABLE public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id UUID,
  reason TEXT NOT NULL,
  before_state JSONB,
  after_state JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.game_economy_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT NOT NULL,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.feature_flags (
  key TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.configuration_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT NOT NULL,
  previous_value JSONB,
  new_value JSONB NOT NULL,
  changed_by UUID REFERENCES public.profiles(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.scheduled_job_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  status TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Idempotent Player Initialization RPC
CREATE OR REPLACE FUNCTION public.initialize_player(
  p_user_id UUID,
  p_email TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet_id UUID;
  v_default_username TEXT;
  v_bank_acct TEXT;
  v_profile_exists BOOLEAN;
BEGIN
  SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = p_user_id) INTO v_profile_exists;

  IF NOT v_profile_exists THEN
    v_default_username := 'trader_' || substr(replace(p_user_id::TEXT, '-', ''), 1, 8);
    INSERT INTO public.profiles (id, username, display_name, country, currency)
    VALUES (p_user_id, v_default_username, 'New Trader', 'India', 'INR')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.financial_journey_events (user_id, event_type, title, description)
    VALUES (p_user_id, 'account_created', 'Joined TRADEVERSE', 'Started financial simulation journey in India with â‚¹0.00.');
  END IF;

  INSERT INTO public.user_settings (user_id) VALUES (p_user_id) ON CONFLICT DO NOTHING;
  INSERT INTO public.player_xp (user_id, total_xp, current_level) VALUES (p_user_id, 0, 1) ON CONFLICT DO NOTHING;
  INSERT INTO public.player_reputation (user_id, reputation_score, current_title) VALUES (p_user_id, 0, 'Newcomer') ON CONFLICT DO NOTHING;
  INSERT INTO public.notification_preferences (user_id) VALUES (p_user_id) ON CONFLICT DO NOTHING;
  INSERT INTO public.credit_scores (user_id, score, category) VALUES (p_user_id, 0, 'Not Established') ON CONFLICT DO NOTHING;
  INSERT INTO public.trading_accounts (user_id, allocated_balance, used_margin, realized_pnl, currency) VALUES (p_user_id, 0.00, 0.00, 0.00, 'INR') ON CONFLICT DO NOTHING;
  INSERT INTO public.trading_analytics (user_id) VALUES (p_user_id) ON CONFLICT DO NOTHING;

  v_bank_acct := 'TVB-' || upper(substr(replace(p_user_id::TEXT, '-', ''), 1, 10));
  INSERT INTO public.bank_accounts (user_id, account_number, savings_balance, emergency_reserve, currency)
  VALUES (p_user_id, v_bank_acct, 0.00, 0.00, 'INR')
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.wallets (user_id, currency, available_balance, reserved_balance)
  VALUES (p_user_id, 'INR', 0.00, 0.00)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT id INTO v_wallet_id FROM public.wallets WHERE user_id = p_user_id;

  INSERT INTO public.wallet_accounts (wallet_id, user_id, account_code, balance)
  VALUES
    (v_wallet_id, p_user_id, 'cash_available', 0.00),
    (v_wallet_id, p_user_id, 'cash_reserved', 0.00),
    (v_wallet_id, p_user_id, 'trading_margin', 0.00),
    (v_wallet_id, p_user_id, 'loan_liability', 0.00),
    (v_wallet_id, p_user_id, 'empire_equity', 0.00),
    (v_wallet_id, p_user_id, 'system_clearing', 0.00)
  ON CONFLICT (wallet_id, account_code) DO NOTHING;

  -- Secure Super-Admin bootstrap for verified super-admin email only
  IF p_email IS NOT NULL AND lower(p_email) = 'xyzapplywork@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_user_id, 'super_admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;

-- 5. Atomic Bank Loan Application & Disbursement
CREATE OR REPLACE FUNCTION public.apply_and_disburse_loan(
  p_user_id UUID,
  p_loan_product_id UUID,
  p_requested_amount NUMERIC
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod public.loan_products%ROWTYPE;
  v_lessons_done INTEGER;
  v_quizzes_passed INTEGER;
  v_active_loans INTEGER;
  v_credit_score INTEGER;
  v_elig_score INTEGER;
  v_app_id UUID;
  v_loan_id UUID;
  v_total_interest NUMERIC(18, 2);
  v_total_repayable NUMERIC(18, 2);
  v_inst_principal NUMERIC(18, 2);
  v_inst_interest NUMERIC(18, 2);
  v_inst_total NUMERIC(18, 2);
  i INTEGER;
BEGIN
  SELECT * INTO v_prod FROM public.loan_products WHERE id = p_loan_product_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Loan product not found or inactive';
  END IF;

  IF p_requested_amount < v_prod.min_amount OR p_requested_amount > v_prod.max_amount THEN
    RAISE EXCEPTION 'Requested amount must be between â‚¹% and â‚¹%', v_prod.min_amount, v_prod.max_amount;
  END IF;

  SELECT COUNT(*) INTO v_active_loans FROM public.loans WHERE user_id = p_user_id AND status = 'active';
  IF v_active_loans >= 2 THEN
    RAISE EXCEPTION 'Maximum 2 active virtual loans allowed at a time';
  END IF;

  SELECT COUNT(*) INTO v_lessons_done FROM public.lesson_progress WHERE user_id = p_user_id AND completed = TRUE;
  SELECT COUNT(DISTINCT quiz_id) INTO v_quizzes_passed FROM public.quiz_attempts WHERE user_id = p_user_id AND passed = TRUE;
  SELECT COALESCE(score, 0) INTO v_credit_score FROM public.credit_scores WHERE user_id = p_user_id;

  v_elig_score := LEAST(100, (v_lessons_done * 15) + (v_quizzes_passed * 25) + CASE WHEN v_credit_score > 0 THEN LEAST(30, v_credit_score / 30) ELSE 0 END);

  IF v_lessons_done < v_prod.min_lessons_completed THEN
    RAISE EXCEPTION 'Complete at least % Financial Academy lessons before applying for this loan', v_prod.min_lessons_completed;
  END IF;

  IF v_elig_score < v_prod.min_eligibility_score THEN
    RAISE EXCEPTION 'Eligibility score (%) is below required %', v_elig_score, v_prod.min_eligibility_score;
  END IF;

  IF v_credit_score < v_prod.min_credit_score THEN
    RAISE EXCEPTION 'Credit score (%) is below required %', v_credit_score, v_prod.min_credit_score;
  END IF;

  v_total_interest := ROUND(p_requested_amount * (v_prod.annual_interest_rate / 100.0) * (v_prod.duration_days / 365.0), 2);
  v_total_repayable := p_requested_amount + v_total_interest;

  INSERT INTO public.loan_applications (user_id, loan_product_id, requested_amount, eligibility_score, status, decision_reason, reviewed_at)
  VALUES (p_user_id, p_loan_product_id, p_requested_amount, v_elig_score, 'disbursed', 'Approved via automated Tradeverse Bank eligibility engine', NOW())
  RETURNING id INTO v_app_id;

  INSERT INTO public.loans (
    user_id, application_id, loan_product_id, principal_amount, interest_rate,
    total_interest, total_repayable, amount_repaid, outstanding_balance, status, due_date
  ) VALUES (
    p_user_id, v_app_id, p_loan_product_id, p_requested_amount, v_prod.annual_interest_rate,
    v_total_interest, v_total_repayable, 0.00, v_total_repayable, 'active', NOW() + (v_prod.duration_days || ' days')::INTERVAL
  ) RETURNING id INTO v_loan_id;

  v_inst_principal := ROUND(p_requested_amount / v_prod.installment_count, 2);
  v_inst_interest := ROUND(v_total_interest / v_prod.installment_count, 2);
  v_inst_total := v_inst_principal + v_inst_interest;

  FOR i IN 1..v_prod.installment_count LOOP
    INSERT INTO public.loan_installments (
      loan_id, user_id, installment_number, principal_component, interest_component,
      total_due, due_date, status
    ) VALUES (
      v_loan_id, p_user_id, i, v_inst_principal, v_inst_interest,
      v_inst_total, NOW() + ((v_prod.duration_days / v_prod.installment_count) * i || ' days')::INTERVAL, 'pending'
    );
  END LOOP;

  -- Credit Central Wallet & Trading Allocation
  PERFORM public.apply_wallet_transaction(
    p_user_id,
    'virtual_loan_disbursement',
    p_requested_amount,
    'credit',
    'Tradeverse Bank Virtual Loan Disbursement (' || v_prod.name || ')',
    'loan',
    v_loan_id,
    'loan_disburse_' || v_loan_id::TEXT,
    'loan_liability'
  );

  -- Initialize credit score if not yet established
  IF v_credit_score = 0 THEN
    UPDATE public.credit_scores SET score = 620, category = 'Fair', updated_at = NOW() WHERE user_id = p_user_id;
    INSERT INTO public.credit_history (user_id, previous_score, new_score, change_delta, reason)
    VALUES (p_user_id, 0, 620, 620, 'Initial credit profile established upon first virtual loan');
  END IF;

  INSERT INTO public.financial_journey_events (user_id, event_type, title, description)
  VALUES (p_user_id, 'loan_approved', 'Virtual Loan Approved', 'Disbursed â‚¹' || p_requested_amount::TEXT || ' from Tradeverse Bank.');

  INSERT INTO public.notifications (user_id, notification_type, title, body, link_url, dedup_key)
  VALUES (p_user_id, 'loan_approval', 'Loan Disbursed', 'â‚¹' || p_requested_amount::TEXT || ' virtual loan credited to your central wallet.', '/bank', 'loan_' || v_loan_id::TEXT);

  RETURN v_loan_id;
END;
$$;

-- 6. Atomic Loan Repayment RPC
CREATE OR REPLACE FUNCTION public.repay_loan_installment(
  p_user_id UUID,
  p_loan_id UUID,
  p_installment_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_loan public.loans%ROWTYPE;
  v_inst public.loan_installments%ROWTYPE;
  v_tx_id UUID;
  v_remaining_due NUMERIC(18, 2);
  v_new_outstanding NUMERIC(18, 2);
  v_old_score INTEGER;
  v_new_score INTEGER;
  v_pending_count INTEGER;
BEGIN
  SELECT * INTO v_loan FROM public.loans WHERE id = p_loan_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND OR v_loan.status <> 'active' THEN
    RAISE EXCEPTION 'Active loan not found';
  END IF;

  SELECT * INTO v_inst FROM public.loan_installments WHERE id = p_installment_id AND loan_id = p_loan_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND OR v_inst.status = 'paid' THEN
    RAISE EXCEPTION 'Unpaid installment not found';
  END IF;

  v_remaining_due := v_inst.total_due - v_inst.amount_paid;

  v_tx_id := public.apply_wallet_transaction(
    p_user_id,
    'loan_repayment',
    v_remaining_due,
    'debit',
    'Loan Instalment #' || v_inst.installment_number || ' Repayment',
    'loan_installment',
    v_inst.id,
    'repay_inst_' || v_inst.id::TEXT,
    'loan_liability'
  );

  UPDATE public.loan_installments
  SET amount_paid = total_due, status = 'paid', paid_at = NOW()
  WHERE id = v_inst.id;

  INSERT INTO public.loan_payments (loan_id, installment_id, user_id, amount, ledger_transaction_id)
  VALUES (v_loan.id, v_inst.id, p_user_id, v_remaining_due, v_tx_id);

  v_new_outstanding := GREATEST(0, v_loan.outstanding_balance - v_remaining_due);

  SELECT COUNT(*) INTO v_pending_count FROM public.loan_installments WHERE loan_id = v_loan.id AND status <> 'paid';

  UPDATE public.loans
  SET amount_repaid = amount_repaid + v_remaining_due,
      outstanding_balance = v_new_outstanding,
      status = CASE WHEN v_pending_count = 0 THEN 'closed' ELSE 'active' END,
      closed_at = CASE WHEN v_pending_count = 0 THEN NOW() ELSE NULL END
  WHERE id = v_loan.id;

  -- Update credit score positively
  SELECT score INTO v_old_score FROM public.credit_scores WHERE user_id = p_user_id;
  v_new_score := LEAST(1000, COALESCE(v_old_score, 620) + 18);
  UPDATE public.credit_scores
  SET score = v_new_score,
      category = CASE
        WHEN v_new_score >= 850 THEN 'Exceptional'
        WHEN v_new_score >= 750 THEN 'Prime'
        WHEN v_new_score >= 650 THEN 'Good'
        WHEN v_new_score >= 500 THEN 'Fair'
        ELSE 'Building'
      END,
      on_time_payments = on_time_payments + 1,
      updated_at = NOW()
  WHERE user_id = p_user_id;

  INSERT INTO public.credit_history (user_id, previous_score, new_score, change_delta, reason)
  VALUES (p_user_id, COALESCE(v_old_score, 620), v_new_score, v_new_score - COALESCE(v_old_score, 620), 'Timely loan instalment #' || v_inst.installment_number || ' repayment');

  RETURN v_tx_id;
END;
$$;

-- 7. Atomic Simulated Trading Engine RPCs
CREATE OR REPLACE FUNCTION public.place_and_execute_trade(
  p_user_id UUID,
  p_asset_id UUID,
  p_side TEXT,
  p_order_type TEXT,
  p_amount_inr NUMERIC,
  p_stop_loss NUMERIC DEFAULT NULL,
  p_take_profit NUMERIC DEFAULT NULL,
  p_trading_mode TEXT DEFAULT 'live_sim'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_asset public.trading_assets%ROWTYPE;
  v_fee_inr NUMERIC(18, 2);
  v_total_debit NUMERIC(18, 2);
  v_exec_price NUMERIC(18, 4);
  v_quantity NUMERIC(18, 6);
  v_order_id UUID;
  v_pos_id UUID;
  v_exec_id UUID;
BEGIN
  SELECT * INTO v_asset FROM public.trading_assets WHERE id = p_asset_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trading asset not found or inactive';
  END IF;

  IF p_amount_inr < v_asset.min_order_inr THEN
    RAISE EXCEPTION 'Minimum order amount is â‚¹%', v_asset.min_order_inr;
  END IF;

  v_fee_inr := ROUND(p_amount_inr * (v_asset.fee_bps / 10000.0), 2);
  v_total_debit := p_amount_inr + v_fee_inr;

  -- Reserve margin + fee from central wallet
  PERFORM public.apply_wallet_transaction(
    p_user_id,
    'trading_allocation',
    p_amount_inr,
    'debit',
    'Margin reserved for ' || upper(p_side) || ' ' || v_asset.symbol,
    'trading_asset',
    v_asset.id,
    NULL,
    'trading_margin'
  );

  IF v_fee_inr > 0 THEN
    PERFORM public.apply_wallet_transaction(
      p_user_id,
      'trading_fee',
      v_fee_inr,
      'debit',
      'Simulated execution fee for ' || v_asset.symbol,
      'trading_asset',
      v_asset.id,
      NULL,
      'system_clearing'
    );
  END IF;

  -- Apply simulated spread
  IF p_side = 'buy' THEN
    v_exec_price := ROUND(v_asset.current_price * (1 + (v_asset.spread_bps / 20000.0)), 4);
  ELSE
    v_exec_price := ROUND(v_asset.current_price * (1 - (v_asset.spread_bps / 20000.0)), 4);
  END IF;

  v_quantity := ROUND(p_amount_inr / v_exec_price, 6);

  INSERT INTO public.trading_orders (
    user_id, asset_id, side, order_type, amount_inr, requested_price, executed_price,
    stop_loss, take_profit, fee_inr, status, trading_mode, filled_at
  ) VALUES (
    p_user_id, v_asset.id, p_side, p_order_type, p_amount_inr, v_asset.current_price, v_exec_price,
    p_stop_loss, p_take_profit, v_fee_inr, 'filled', p_trading_mode, NOW()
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

  RETURN v_pos_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.close_trading_position(
  p_user_id UUID,
  p_position_id UUID,
  p_close_price NUMERIC DEFAULT NULL
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pos public.trading_positions%ROWTYPE;
  v_asset public.trading_assets%ROWTYPE;
  v_exit_price NUMERIC(18, 4);
  v_pnl NUMERIC(18, 2);
  v_return_amount NUMERIC(18, 2);
BEGIN
  SELECT * INTO v_pos FROM public.trading_positions WHERE id = p_position_id AND user_id = p_user_id AND status = 'open' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Open position not found';
  END IF;

  SELECT * INTO v_asset FROM public.trading_assets WHERE id = v_pos.asset_id;
  v_exit_price := COALESCE(p_close_price, v_asset.current_price);

  IF v_pos.direction = 'long' THEN
    v_pnl := ROUND((v_exit_price - v_pos.entry_price) * v_pos.quantity, 2);
  ELSE
    v_pnl := ROUND((v_pos.entry_price - v_exit_price) * v_pos.quantity, 2);
  END IF;

  -- Cap loss at margin_inr to prevent negative balance exploits
  IF v_pnl < -v_pos.margin_inr THEN
    v_pnl := -v_pos.margin_inr;
  END IF;

  v_return_amount := v_pos.margin_inr + v_pnl;

  UPDATE public.trading_positions
  SET exit_price = v_exit_price, realized_pnl = v_pnl, status = 'closed', closed_at = NOW()
  WHERE id = v_pos.id;

  UPDATE public.trading_accounts
  SET used_margin = GREATEST(0, used_margin - v_pos.margin_inr),
      realized_pnl = realized_pnl + v_pnl,
      updated_at = NOW()
  WHERE user_id = p_user_id;

  IF v_return_amount > 0 THEN
    PERFORM public.apply_wallet_transaction(
      p_user_id,
      CASE WHEN v_pnl >= 0 THEN 'trading_profit'::public.ledger_tx_type ELSE 'trading_loss'::public.ledger_tx_type END,
      v_return_amount,
      'credit',
      'Closed ' || upper(v_pos.direction) || ' ' || v_asset.symbol || ' (P/L: â‚¹' || v_pnl::TEXT || ')',
      'trading_position',
      v_pos.id,
      'close_pos_' || v_pos.id::TEXT,
      'trading_margin'
    );
  END IF;

  UPDATE public.trading_analytics
  SET total_trades = total_trades + 1,
      winning_trades = winning_trades + CASE WHEN v_pnl > 0 THEN 1 ELSE 0 END,
      losing_trades = losing_trades + CASE WHEN v_pnl <= 0 THEN 1 ELSE 0 END,
      gross_profit = gross_profit + CASE WHEN v_pnl > 0 THEN v_pnl ELSE 0 END,
      gross_loss = gross_loss + CASE WHEN v_pnl < 0 THEN ABS(v_pnl) ELSE 0 END,
      net_pnl = net_pnl + v_pnl,
      updated_at = NOW()
  WHERE user_id = p_user_id;

  RETURN v_pnl;
END;
$$;

-- 8. Empire & Mission Atomic RPCs
CREATE OR REPLACE FUNCTION public.purchase_empire_asset(
  p_user_id UUID,
  p_catalog_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item public.asset_catalog%ROWTYPE;
  v_tx_id UUID;
  v_asset_id UUID;
  v_tx_type public.ledger_tx_type;
BEGIN
  SELECT * INTO v_item FROM public.asset_catalog WHERE id = p_catalog_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Catalog item not found';
  END IF;

  v_tx_type := CASE
    WHEN v_item.catalog_type = 'property' THEN 'property_purchase'::public.ledger_tx_type
    WHEN v_item.catalog_type = 'business_template' THEN 'business_purchase'::public.ledger_tx_type
    ELSE 'marketplace_purchase'::public.ledger_tx_type
  END;

  v_tx_id := public.apply_wallet_transaction(
    p_user_id,
    v_tx_type,
    v_item.purchase_price,
    'debit',
    'Purchased ' || v_item.name,
    'asset_catalog',
    v_item.id,
    NULL,
    'empire_equity'
  );

  INSERT INTO public.player_assets (user_id, catalog_id, purchase_price, current_valuation)
  VALUES (p_user_id, v_item.id, v_item.purchase_price, v_item.purchase_price)
  RETURNING id INTO v_asset_id;

  IF v_item.catalog_type = 'property' THEN
    INSERT INTO public.properties (user_id, catalog_id, name, category, purchase_price, current_valuation, maintenance_cost, income_potential)
    VALUES (p_user_id, v_item.id, v_item.name, v_item.category, v_item.purchase_price, v_item.purchase_price, v_item.daily_expense, v_item.daily_income);
  ELSIF v_item.catalog_type = 'business_template' THEN
    INSERT INTO public.businesses (user_id, catalog_id, name, business_type, purchase_cost, operating_cost, base_revenue)
    VALUES (p_user_id, v_item.id, v_item.name, v_item.category, v_item.purchase_price, v_item.daily_expense, v_item.daily_income);
  END IF;

  INSERT INTO public.marketplace_orders (user_id, catalog_id, amount_inr, ledger_transaction_id)
  VALUES (p_user_id, v_item.id, v_item.purchase_price, v_tx_id);

  RETURN v_asset_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_mission_reward(
  p_user_id UUID,
  p_mission_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mission public.missions%ROWTYPE;
  v_prog public.mission_progress%ROWTYPE;
BEGIN
  SELECT * INTO v_mission FROM public.missions WHERE id = p_mission_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mission not found';
  END IF;

  SELECT * INTO v_prog FROM public.mission_progress WHERE user_id = p_user_id AND mission_id = p_mission_id FOR UPDATE;
  IF NOT FOUND OR NOT v_prog.completed THEN
    RAISE EXCEPTION 'Mission not yet completed';
  END IF;

  IF v_prog.claimed THEN
    RAISE EXCEPTION 'Mission reward already claimed';
  END IF;

  UPDATE public.mission_progress SET claimed = TRUE, claimed_at = NOW(), updated_at = NOW() WHERE id = v_prog.id;

  IF v_mission.xp_reward > 0 THEN
    UPDATE public.player_xp
    SET total_xp = total_xp + v_mission.xp_reward,
        current_level = GREATEST(1, FLOOR((-1 + SQRT(1 + 4 * ((total_xp + v_mission.xp_reward) / 250.0))) / 2.0)::INTEGER + 1),
        updated_at = NOW()
    WHERE user_id = p_user_id;
  END IF;

  IF v_mission.inr_reward > 0 THEN
    PERFORM public.apply_wallet_transaction(
      p_user_id,
      'mission_reward',
      v_mission.inr_reward,
      'credit',
      'Mission Reward: ' || v_mission.title,
      'mission',
      v_mission.id,
      'mission_claim_' || p_user_id::TEXT || '_' || v_mission.id::TEXT,
      'system_clearing'
    );
  END IF;

  INSERT INTO public.rewards (user_id, reward_type, source_type, source_id, xp_amount, inr_amount)
  VALUES (p_user_id, 'mission', 'mission', v_mission.id, v_mission.xp_reward, v_mission.inr_reward);
END;
$$;

-- 9. Admin Compensating Ledger Adjustment (Audited, Never Silent)
CREATE OR REPLACE FUNCTION public.admin_adjust_ledger(
  p_admin_id UUID,
  p_target_user_id UUID,
  p_amount NUMERIC,
  p_direction TEXT,
  p_reason TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx_id UUID;
  v_prev_bal NUMERIC(18, 2);
  v_new_bal NUMERIC(18, 2);
BEGIN
  IF NOT public.has_admin_role(p_admin_id, ARRAY['super_admin', 'finance_admin']::public.admin_role_type[]) THEN
    RAISE EXCEPTION 'Unauthorized: Requires super_admin or finance_admin role';
  END IF;

  IF char_length(trim(p_reason)) < 5 THEN
    RAISE EXCEPTION 'A detailed reason is mandatory for administrative adjustments';
  END IF;

  SELECT available_balance INTO v_prev_bal FROM public.wallets WHERE user_id = p_target_user_id;

  v_tx_id := public.apply_wallet_transaction(
    p_target_user_id,
    'administrative_adjustment',
    p_amount,
    p_direction,
    'Admin Adjustment: ' || p_reason,
    'admin',
    p_admin_id,
    NULL,
    'system_clearing',
    p_admin_id,
    jsonb_build_object('reason', p_reason)
  );

  SELECT available_balance INTO v_new_bal FROM public.wallets WHERE user_id = p_target_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, reason, before_state, after_state)
  VALUES (
    p_admin_id,
    'ledger_adjustment',
    'wallet',
    p_target_user_id,
    p_reason,
    jsonb_build_object('available_balance', v_prev_bal),
    jsonb_build_object('available_balance', v_new_bal, 'direction', p_direction, 'amount', p_amount)
  );

  RETURN v_tx_id;
END;
$$;

-- 10. Enable Row Level Security (RLS) across all user-accessible tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_xp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_reputation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_titles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_journey_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trade_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_journals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watchlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competition_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: public read for active public profiles, self read/update (excluding status/verified)
CREATE POLICY "Public profiles are viewable" ON public.profiles FOR SELECT USING (is_public = TRUE OR auth.uid() = id OR public.has_admin_role(auth.uid(), ARRAY['super_admin','support_admin','community_moderator']::public.admin_role_type[]));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users manage own settings" ON public.user_settings FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Admins read roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.has_admin_role(auth.uid(), ARRAY['super_admin']::public.admin_role_type[]));

-- Wallet & Ledger: strictly read-only for owner (mutations only via SECURITY DEFINER RPCs)
CREATE POLICY "Owner reads wallet" ON public.wallets FOR SELECT USING (auth.uid() = user_id OR public.has_admin_role(auth.uid(), ARRAY['super_admin','finance_admin']::public.admin_role_type[]));
CREATE POLICY "Owner reads wallet accounts" ON public.wallet_accounts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads ledger tx" ON public.ledger_transactions FOR SELECT USING (auth.uid() = user_id OR public.has_admin_role(auth.uid(), ARRAY['super_admin','finance_admin']::public.admin_role_type[]));
CREATE POLICY "Owner reads ledger entries" ON public.ledger_entries FOR SELECT USING (EXISTS (SELECT 1 FROM public.ledger_transactions t WHERE t.id = transaction_id AND t.user_id = auth.uid()));

-- Progression & Notifications
CREATE POLICY "Public reads XP" ON public.player_xp FOR SELECT USING (TRUE);
CREATE POLICY "Public reads reputation" ON public.player_reputation FOR SELECT USING (TRUE);
CREATE POLICY "Public reads titles" ON public.player_titles FOR SELECT USING (TRUE);
CREATE POLICY "Public reads journey" ON public.financial_journey_events FOR SELECT USING (TRUE);
CREATE POLICY "Owner manages notifications" ON public.notifications FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Owner manages notif prefs" ON public.notification_preferences FOR ALL USING (auth.uid() = user_id);

-- Bank: read-only for owner
CREATE POLICY "Owner reads bank account" ON public.bank_accounts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone reads active loan products" ON public.loan_products FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Owner reads loan apps" ON public.loan_applications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads loans" ON public.loans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads installments" ON public.loan_installments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads loan payments" ON public.loan_payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads credit score" ON public.credit_scores FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads credit history" ON public.credit_history FOR SELECT USING (auth.uid() = user_id);

-- Trading: read-only for orders/positions/executions, owner manages journals & watchlists
CREATE POLICY "Owner reads trading account" ON public.trading_accounts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone reads active assets" ON public.trading_assets FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Owner reads orders" ON public.trading_orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads positions" ON public.trading_positions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner reads executions" ON public.trade_executions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Owner manages journals" ON public.trading_journals FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public reads trading analytics" ON public.trading_analytics FOR SELECT USING (TRUE);
CREATE POLICY "Owner manages watchlist" ON public.watchlists FOR ALL USING (auth.uid() = user_id);

-- Academy, Missions, Achievements, Catalog
CREATE POLICY "Anyone reads published courses" ON public.courses FOR SELECT USING (is_published = TRUE);
CREATE POLICY "Anyone reads published lessons" ON public.lessons FOR SELECT USING (is_published = TRUE);
CREATE POLICY "Anyone reads published quizzes" ON public.quizzes FOR SELECT USING (is_published = TRUE);
CREATE POLICY "Anyone reads quiz questions" ON public.quiz_questions FOR SELECT USING (TRUE);
CREATE POLICY "Owner manages lesson progress" ON public.lesson_progress FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Owner reads quiz attempts" ON public.quiz_attempts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone reads active missions" ON public.missions FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Owner reads mission progress" ON public.mission_progress FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone reads achievements" ON public.achievements FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Public reads player achievements" ON public.player_achievements FOR SELECT USING (TRUE);
CREATE POLICY "Anyone reads catalog" ON public.asset_catalog FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Public reads player assets" ON public.player_assets FOR SELECT USING (TRUE);
CREATE POLICY "Public reads properties" ON public.properties FOR SELECT USING (TRUE);
CREATE POLICY "Public reads businesses" ON public.businesses FOR SELECT USING (TRUE);

-- Social, News, Competitions
CREATE POLICY "Public reads visible posts" ON public.posts FOR SELECT USING (NOT is_hidden);
CREATE POLICY "Users create/edit own posts" ON public.posts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public reads visible comments" ON public.post_comments FOR SELECT USING (NOT is_hidden);
CREATE POLICY "Users create/delete own comments" ON public.post_comments FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public reads reactions" ON public.post_reactions FOR SELECT USING (TRUE);
CREATE POLICY "Users manage own reactions" ON public.post_reactions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own saves" ON public.post_saves FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public reads follows" ON public.follows FOR SELECT USING (TRUE);
CREATE POLICY "Users manage own follows" ON public.follows FOR ALL USING (auth.uid() = follower_id);
CREATE POLICY "Public reads clubs" ON public.clubs FOR SELECT USING (is_public = TRUE);
CREATE POLICY "Public reads club members" ON public.club_members FOR SELECT USING (TRUE);
CREATE POLICY "Users manage own club membership" ON public.club_members FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public reads club posts" ON public.club_posts FOR SELECT USING (TRUE);
CREATE POLICY "Members create club posts" ON public.club_posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Public reads published news" ON public.news_items FOR SELECT USING (is_published = TRUE);
CREATE POLICY "Public reads market events" ON public.market_events FOR SELECT USING (TRUE);
CREATE POLICY "Public reads competitions" ON public.competitions FOR SELECT USING (TRUE);
CREATE POLICY "Public reads participants" ON public.competition_participants FOR SELECT USING (TRUE);
CREATE POLICY "Users join competitions" ON public.competition_participants FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Public reads shared analysis" ON public.shared_analysis FOR SELECT USING (TRUE);
CREATE POLICY "Users publish analysis" ON public.shared_analysis FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins read audit logs" ON public.admin_audit_logs FOR SELECT USING (public.has_admin_role(auth.uid(), ARRAY['super_admin','finance_admin','analytics_viewer']::public.admin_role_type[]));
-- TRADEVERSE Migration 0005: Initial Seed Data (India-first, INR-denominated)

-- 1. Market Data Sources & Trading Assets
INSERT INTO public.market_data_sources (code, name, is_simulated, disclaimer) VALUES
  ('tv_sim_engine', 'Tradeverse Practice Market Feed', TRUE, 'Simulated INR-denominated practice market data for educational use.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.trading_assets (symbol, name, asset_class, quote_currency, current_price, daily_open_price, spread_bps, fee_bps, min_order_inr, max_leverage, is_default, is_active) VALUES
  ('XAUINR', 'Gold / Indian Rupee (10g)', 'commodity', 'INR', 78450.0000, 77920.0000, 5.00, 4.00, 500.00, 5.00, TRUE, TRUE),
  ('XAGINR', 'Silver / Indian Rupee (1kg)', 'commodity', 'INR', 92400.0000, 91850.0000, 6.00, 4.00, 500.00, 5.00, FALSE, TRUE),
  ('NIFTY50', 'NIFTY 50 Index Sim', 'index', 'INR', 24380.5000, 24290.0000, 4.00, 3.00, 1000.00, 5.00, FALSE, TRUE),
  ('RELIANCE', 'Reliance Industries Sim', 'equity', 'INR', 1295.4000, 1282.0000, 5.00, 4.00, 500.00, 3.00, FALSE, TRUE),
  ('USDINR', 'US Dollar / Indian Rupee', 'forex', 'INR', 84.6200, 84.5500, 3.00, 2.50, 500.00, 10.00, FALSE, TRUE)
ON CONFLICT (symbol) DO NOTHING;

-- 2. Tradeverse Bank Loan Products
INSERT INTO public.loan_products (code, name, description, min_amount, max_amount, annual_interest_rate, duration_days, installment_count, min_eligibility_score, min_credit_score, min_lessons_completed, tier_level) VALUES
  ('starter_micro', 'Starter Micro Trading Loan', 'Designed for new players who completed their first Academy lessons and risk quiz.', 5000.00, 15000.00, 8.00, 28, 4, 40, 0, 2, 1),
  ('trader_growth', 'Trader Growth Capital', 'Expand your virtual trading margin after establishing a positive repayment track record.', 20000.00, 75000.00, 10.00, 42, 6, 65, 600, 4, 2),
  ('capital_expansion', 'Capital Expansion Loan', 'Mid-tier financing for disciplined traders and first-time business owners.', 75000.00, 250000.00, 11.50, 60, 6, 75, 680, 6, 3),
  ('empire_builder', 'Empire Builder Credit Line', 'High-limit institutional virtual credit for top-tier creditworthiness.', 250000.00, 1000000.00, 12.00, 90, 9, 85, 760, 8, 4)
ON CONFLICT (code) DO NOTHING;

-- 3. Financial Academy Courses, Lessons & Quizzes
WITH c1 AS (
  INSERT INTO public.courses (slug, title, category, description, difficulty, sort_order)
  VALUES ('market-fundamentals', 'Financial Market Fundamentals', 'Financial market fundamentals', 'Understand how Indian and global markets operate, why prices move, and how INR-denominated instruments work.', 'beginner', 1)
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
c2 AS (
  INSERT INTO public.courses (slug, title, category, description, difficulty, sort_order)
  VALUES ('charting-and-structure', 'Candlesticks, Trends & Support/Resistance', 'Candlestick basics', 'Read price action like a pro: candlestick anatomy, market structure, and key support/resistance zones.', 'beginner', 2)
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
c3 AS (
  INSERT INTO public.courses (slug, title, category, description, difficulty, sort_order)
  VALUES ('risk-and-position-sizing', 'Risk Management & Position Sizing', 'Risk management', 'Protect your virtual capital with strict stop-losses, R:R ratios, and 1-2% position sizing rules.', 'intermediate', 3)
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
l1 AS (
  INSERT INTO public.lessons (course_id, slug, title, explanation, examples, chart_pattern, xp_reward, sort_order)
  SELECT id, 'what-moves-markets', 'What Moves Markets & Why You Start at â‚¹0',
    'Markets move on supply, demand, macroeconomic data (like RBI repo rate decisions and CPI inflation), and participant expectations. In TRADEVERSE, you start with â‚¹0 so you learn capital preservation before taking risk.',
    'Example: When RBI signals lower interest rates or global uncertainty rises, Gold (XAUINR) often sees higher demand from Indian investors hedging inflation.',
    'trend_uptrend', 60, 1 FROM c1
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
l2 AS (
  INSERT INTO public.lessons (course_id, slug, title, explanation, examples, chart_pattern, xp_reward, sort_order)
  SELECT id, 'candlestick-anatomy', 'Reading Candlesticks & Support/Resistance',
    'Every candlestick shows Open, High, Low, and Close (OHLC) for a chosen timeframe. Green candles close higher than they open; red candles close lower. Support is a price floor where buyers step in; resistance is a ceiling where sellers appear.',
    'Example: On XAUINR 15m chart, if price bounces twice off â‚¹77,800 with long lower wicks, â‚¹77,800 acts as a support zone.',
    'support_resistance', 75, 1 FROM c2
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
l3 AS (
  INSERT INTO public.lessons (course_id, slug, title, explanation, examples, chart_pattern, xp_reward, sort_order)
  SELECT id, 'position-sizing-101', 'The 2% Risk Rule & Stop-Loss Discipline',
    'Never risk more than 1% to 2% of your trading capital on a single trade. Position size depends on your stop-loss distanceâ€”not guesswork. Always set a Stop Loss and Take Profit before entering.',
    'Example: With â‚¹10,000 capital and a 2% max risk (â‚¹200), if your stop-loss is 1% away from entry, your position size can be â‚¹20,000 notional (or â‚¹10,000 at 2% SL).',
    'risk_reward', 90, 1 FROM c3
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
q1 AS (
  INSERT INTO public.quizzes (lesson_id, title, passing_score, xp_reward, is_bank_assessment)
  SELECT id, 'Bank Readiness: Market & Risk Assessment', 70, 100, TRUE FROM l3
  RETURNING id
)
INSERT INTO public.quiz_questions (quiz_id, question_text, options, correct_option_index, explanation, sort_order)
SELECT id, 'If your virtual capital is â‚¹10,000 and you follow the 2% risk rule, what is the maximum amount you should risk on one trade?',
  '["â‚¹200", "â‚¹1,000", "â‚¹2,000", "â‚¹5,000"]'::JSONB, 0, '2% of â‚¹10,000 is â‚¹200. Keeping per-trade risk small protects you from a losing streak.', 1 FROM q1
UNION ALL
SELECT id, 'What does a green candlestick with a long lower wick near a prior low usually indicate?',
  '["Strong selling pressure at the close", "Buyers rejected lower prices at a support zone", "Market is closed", "Zero trading volume"]'::JSONB, 1, 'A long lower wick shows price dipped but buyers pushed it back up, rejecting lower levels.', 2 FROM q1
UNION ALL
SELECT id, 'Why should a trader set a Stop Loss before entering a position?',
  '["To guarantee a profit", "To pre-define maximum loss and avoid emotional decisions", "To increase brokerage fees", "To bypass margin rules"]'::JSONB, 1, 'A pre-defined Stop Loss caps downside risk objectively.', 3 FROM q1;

-- 4. Missions
INSERT INTO public.missions (code, title, description, mission_type, requirement_type, requirement_target, xp_reward, inr_reward) VALUES
  ('m_first_lesson', 'Academy Initiate', 'Complete your first 2 lessons in the Financial Academy.', 'beginner', 'lessons_completed', 2, 120, 0.00),
  ('m_bank_quiz', 'Pass Bank Assessment', 'Pass the Bank Readiness Market & Risk Assessment quiz.', 'banking', 'quizzes_passed', 1, 150, 500.00),
  ('m_first_trade', 'First Simulated Trade', 'Execute your first simulated trade in the Trading Arena with a Stop Loss.', 'trading', 'trades_executed', 1, 150, 1000.00),
  ('m_first_repay', 'Credit Builder', 'Repay your first Tradeverse Bank loan instalment on time.', 'banking', 'installments_paid', 1, 200, 1500.00),
  ('m_first_property', 'Empire Foundation', 'Purchase your first virtual property or business.', 'empire', 'assets_owned', 1, 250, 2500.00),
  ('m_social_post', 'Community Voice', 'Publish a market discussion or trading journal post in the Social Hub.', 'social', 'posts_created', 1, 100, 500.00)
ON CONFLICT (code) DO NOTHING;

-- 5. Achievements
INSERT INTO public.achievements (code, name, description, category, icon_name, xp_reward, reputation_reward) VALUES
  ('first_lesson', 'First Lesson', 'Completed your first Financial Academy lesson.', 'learning', 'book-open', 50, 15),
  ('first_loan', 'First Loan', 'Qualified for and received your first Tradeverse Bank virtual loan.', 'banking', 'landmark', 100, 25),
  ('first_trade', 'First Trade', 'Executed your first simulated market trade.', 'trading', 'candlestick-chart', 100, 25),
  ('first_repayment', 'First Repayment', 'Completed your first virtual loan instalment repayment.', 'banking', 'shield-check', 120, 40),
  ('risk_manager', 'Risk Manager', 'Executed 5 trades with Stop Loss & Take Profit configured.', 'trading', 'shield', 200, 60),
  ('trading_veteran', 'Trading Veteran', 'Completed 25 simulated trades.', 'trading', 'trophy', 350, 100),
  ('first_business', 'First Business', 'Established your first virtual business in India.', 'empire', 'briefcase', 200, 50),
  ('property_owner', 'Property Owner', 'Purchased your first virtual property.', 'empire', 'building-2', 200, 50),
  ('millionaire', 'Virtual Millionaire', 'Reached â‚¹10,00,000.00 in verified net worth.', 'empire', 'crown', 500, 150),
  ('billionaire', 'Virtual Billionaire', 'Reached â‚¹1,00,00,00,000.00 in verified net worth.', 'empire', 'gem', 1500, 500),
  ('community_contributor', 'Community Contributor', 'Published 5 helpful posts or analyses.', 'social', 'message-square', 150, 75),
  ('championship_winner', 'Championship Winner', 'Finished Top 3 in an official Tradeverse competition.', 'competition', 'medal', 600, 250)
ON CONFLICT (code) DO NOTHING;

-- 6. Empire Asset Catalog (Properties, Businesses, Vehicles, Equipment, Cosmetics)
INSERT INTO public.asset_catalog (code, name, description, catalog_type, category, purchase_price, daily_income, daily_expense, min_level, min_credit_score) VALUES
  ('prop_mumbai_studio', 'Andheri Co-Work Desk & Studio', 'Compact starter commercial studio in Mumbai for independent traders.', 'property', 'Residential & Studio', 25000.00, 450.00, 120.00, 1, 0),
  ('prop_bengaluru_office', 'Indiranagar Boutique Office', 'Modern tech-ready trading & analytics office in Bengaluru.', 'property', 'Commercial Office', 150000.00, 2800.00, 750.00, 2, 620),
  ('prop_bkc_tower_suite', 'BKC Financial District Suite', 'Prestigious Bandra-Kurla Complex commercial floor.', 'property', 'Premium Commercial', 850000.00, 16500.00, 4200.00, 4, 700),
  ('biz_chai_cafe', 'Filter Kaapi & Chai Lounge', 'High-footfall neighborhood specialty cafe generating steady virtual cashflow.', 'business_template', 'Cafe', 40000.00, 1200.00, 450.00, 1, 0),
  ('biz_retail_mart', 'Metro Express Retail Store', 'Neighborhood convenience & essentials retail outlet.', 'business_template', 'Retail store', 120000.00, 3600.00, 1300.00, 2, 620),
  ('biz_fintech_studio', 'Quant Analytics Tech Firm', 'Boutique financial software & research company.', 'business_template', 'Technology company', 450000.00, 14000.00, 5200.00, 3, 680),
  ('equip_dual_monitor', 'Pro Dual-Monitor Trading Desk', 'Ergonomic multi-screen workstation setup.', 'trading_equipment', 'Trading Equipment', 15000.00, 0.00, 0.00, 1, 0),
  ('veh_ev_sedan', 'Executive Electric Sedan', 'Clean city commuter for your virtual business empire.', 'vehicle', 'Vehicles', 85000.00, 0.00, 150.00, 2, 0),
  ('cosm_gold_badge', 'Founder Gold Profile Frame', 'Distinguished gold border for your public Tradeverse profile.', 'cosmetic', 'Cosmetic', 5000.00, 0.00, 0.00, 1, 0)
ON CONFLICT (code) DO NOTHING;

-- 7. News, Market Events, Clubs & Competitions
INSERT INTO public.news_items (news_type, title, summary, body, is_fictional, source_label) VALUES
  ('platform_announcement', 'Welcome to TRADEVERSE Season 1: India Financial Simulation', 'Start at â‚¹0, master the Financial Academy, qualify for Tradeverse Bank credit, and build your empire.', 'Every player begins on a level playing field with â‚¹0.00 virtual INR. Complete Academy lessons, pass the Bank Readiness Assessment, unlock your first virtual loan, and trade XAUINR with disciplined risk management.', TRUE, 'Tradeverse Platform Team'),
  ('market_news', 'Gold (XAUINR) Holds Firm Amid Global Macro Watch', 'Simulated domestic gold prices consolidate near â‚¹78,450 per 10g ahead of key central bank commentary.', 'Traders are watching support near â‚¹77,800 and resistance around â‚¹79,100. Practice identifying key levels on the 15m and 1h charts before placing orders.', TRUE, 'Tradeverse Simulation Desk'),
  ('empire_news', 'BKC & Indiranagar Commercial Properties Now Open', 'Eligible players with established credit scores can now acquire commercial real estate in the Empire Marketplace.', 'Build recurring virtual cashflow by pairing commercial offices with high-reputation businesses.', TRUE, 'Tradeverse Empire Gazette');

INSERT INTO public.market_events (event_type, title, scenario_description, is_fictional, source_label, learning_outcome, impact_direction) VALUES
  ('Interest-rate announcement', 'RBI Monetary Policy Hold Scenario', 'The central bank keeps the policy repo rate unchanged while noting sticky food inflation. Bond yields steady and INR remains range-bound.', TRUE, 'Simulated Educational Scenario', 'Learn how rate expectations influence USDINR and domestic Gold (XAUINR) pricing.', 'neutral'),
  ('Market volatility scenario', 'Global Safe-Haven Spike', 'Unexpected geopolitical headlines trigger a sharp intraday bid in Gold (XAUINR) with widened spreads.', TRUE, 'Simulated Educational Scenario', 'Practice adjusting position size down when volatility and spreads widen.', 'bullish');

INSERT INTO public.clubs (slug, name, description) VALUES
  ('gold-traders-club', 'Gold Traders Club', 'Focused on XAUINR price action, macro drivers, and disciplined risk management.'),
  ('beginner-traders', 'Beginner Traders', 'A supportive space for newcomers starting at â‚¹0 to ask questions and share lessons.'),
  ('technical-analysis-club', 'Technical Analysis Club', 'Clean candlestick structure, support/resistance, and multi-timeframe setups.'),
  ('empire-builders', 'Empire Builders', 'Strategies for scaling virtual businesses, properties, and net worth.')
ON CONFLICT (slug) DO NOTHING;

WITH s1 AS (
  INSERT INTO public.seasons (name, starts_at, ends_at, status)
  VALUES ('Season 1: Genesis', NOW() - INTERVAL '3 days', NOW() + INTERVAL '27 days', 'active')
  RETURNING id
)
INSERT INTO public.competitions (season_id, title, description, competition_type, asset_symbol, starting_capital_inr, ranking_metric, rewards_summary, starts_at, ends_at, status)
SELECT id, 'Weekly XAUINR Risk-Adjusted Challenge', 'Trade Gold (XAUINR) with strict stop-loss discipline. Ranked by risk-adjusted return and low drawdown.', 'weekly_trading', 'XAUINR', 50000.00, 'risk_adjusted_return', '500 XP + Championship Badge + â‚¹25,000 Virtual Prize', NOW() - INTERVAL '1 day', NOW() + INTERVAL '6 days', 'active' FROM s1
UNION ALL
SELECT id, 'Best Market Analysis Cup', 'Publish clear, well-reasoned XAUINR or NIFTY50 trade analyses with defined entry, SL, and target.', 'best_analysis', 'XAUINR', 0.00, 'community_accuracy', '350 XP + Analyst Title Boost', NOW() - INTERVAL '2 days', NOW() + INTERVAL '12 days', 'active' FROM s1;

INSERT INTO public.game_economy_settings (key, value, description) VALUES
  ('starting_balance_inr', '0'::JSONB, 'Locked starting virtual INR balance for all new players'),
  ('max_active_loans', '2'::JSONB, 'Maximum concurrent active virtual loans per player'),
  ('max_post_length', '2000'::JSONB, 'Maximum character length for community feed posts'),
  ('default_asset_symbol', '"XAUINR"'::JSONB, 'Default Trading Arena instrument')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.feature_flags (key, enabled, description) VALUES
  ('trading_arena_enabled', TRUE, 'Enable simulated Trading Arena'),
  ('tradeverse_bank_enabled', TRUE, 'Enable Tradeverse Bank loans and credit system'),
  ('empire_marketplace_enabled', TRUE, 'Enable Empire properties, businesses, and marketplace'),
  ('social_hub_enabled', TRUE, 'Enable Community Feed, Clubs, and Leaderboards')
ON CONFLICT (key) DO NOTHING;
-- TRADEVERSE Migration 0006: Legal Document Versioning & User Consent Records

CREATE TABLE IF NOT EXISTS public.legal_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  version TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  sections JSONB NOT NULL DEFAULT '[]'::JSONB,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  requires_reconsent BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(slug, version)
);

CREATE INDEX IF NOT EXISTS idx_legal_docs_slug_current
  ON public.legal_documents(slug, is_current);

CREATE TABLE IF NOT EXISTS public.user_legal_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version TEXT NOT NULL,
  privacy_version TEXT NOT NULL,
  marketing_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  cookie_analytics_consent BOOLEAN NOT NULL DEFAULT FALSE,
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_user_consents_user
  ON public.user_legal_consents(user_id, consented_at DESC);

ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_legal_consents ENABLE ROW LEVEL SECURITY;

-- Public can read all published legal documents without login
CREATE POLICY "Anyone reads legal documents"
  ON public.legal_documents FOR SELECT
  USING (TRUE);

-- Only super_admin or content_admin can manage legal documents
CREATE POLICY "Admins manage legal documents"
  ON public.legal_documents FOR ALL
  USING (
    public.has_admin_role(
      auth.uid(),
      ARRAY['super_admin', 'content_admin']::public.admin_role_type[]
    )
  );

-- Users can read their own consent records; admins can review all
CREATE POLICY "Owner or admin reads consents"
  ON public.user_legal_consents FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.has_admin_role(
      auth.uid(),
      ARRAY['super_admin', 'support_admin', 'analytics_viewer']::public.admin_role_type[]
    )
  );

-- Users can insert their own consent record (immutable: no UPDATE/DELETE policy for users)
CREATE POLICY "User records own consent"
  ON public.user_legal_consents FOR INSERT
  WITH CHECK (auth.uid() = user_id);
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
    RAISE EXCEPTION 'Minimum order amount is â‚¹%', v_asset.min_order_inr;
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
