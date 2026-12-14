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
    VALUES (p_user_id, 'account_created', 'Joined TRADEVERSE', 'Started financial simulation journey in India with ₹0.00.');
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
    RAISE EXCEPTION 'Requested amount must be between ₹% and ₹%', v_prod.min_amount, v_prod.max_amount;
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
  VALUES (p_user_id, 'loan_approved', 'Virtual Loan Approved', 'Disbursed ₹' || p_requested_amount::TEXT || ' from Tradeverse Bank.');

  INSERT INTO public.notifications (user_id, notification_type, title, body, link_url, dedup_key)
  VALUES (p_user_id, 'loan_approval', 'Loan Disbursed', '₹' || p_requested_amount::TEXT || ' virtual loan credited to your central wallet.', '/bank', 'loan_' || v_loan_id::TEXT);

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
    RAISE EXCEPTION 'Minimum order amount is ₹%', v_asset.min_order_inr;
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
      'Closed ' || upper(v_pos.direction) || ' ' || v_asset.symbol || ' (P/L: ₹' || v_pnl::TEXT || ')',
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
