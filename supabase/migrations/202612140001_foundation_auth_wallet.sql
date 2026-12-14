-- TRADEVERSE Migration 0001: Foundation, Auth, Profiles, Central Wallet & Double-Entry Ledger
-- Non-negotiable rules: Country locked to India, Currency locked to INR, Starting balance ₹0.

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
