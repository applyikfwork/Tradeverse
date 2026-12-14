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
  SELECT id, 'what-moves-markets', 'What Moves Markets & Why You Start at ₹0',
    'Markets move on supply, demand, macroeconomic data (like RBI repo rate decisions and CPI inflation), and participant expectations. In TRADEVERSE, you start with ₹0 so you learn capital preservation before taking risk.',
    'Example: When RBI signals lower interest rates or global uncertainty rises, Gold (XAUINR) often sees higher demand from Indian investors hedging inflation.',
    'trend_uptrend', 60, 1 FROM c1
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
l2 AS (
  INSERT INTO public.lessons (course_id, slug, title, explanation, examples, chart_pattern, xp_reward, sort_order)
  SELECT id, 'candlestick-anatomy', 'Reading Candlesticks & Support/Resistance',
    'Every candlestick shows Open, High, Low, and Close (OHLC) for a chosen timeframe. Green candles close higher than they open; red candles close lower. Support is a price floor where buyers step in; resistance is a ceiling where sellers appear.',
    'Example: On XAUINR 15m chart, if price bounces twice off ₹77,800 with long lower wicks, ₹77,800 acts as a support zone.',
    'support_resistance', 75, 1 FROM c2
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
l3 AS (
  INSERT INTO public.lessons (course_id, slug, title, explanation, examples, chart_pattern, xp_reward, sort_order)
  SELECT id, 'position-sizing-101', 'The 2% Risk Rule & Stop-Loss Discipline',
    'Never risk more than 1% to 2% of your trading capital on a single trade. Position size depends on your stop-loss distance—not guesswork. Always set a Stop Loss and Take Profit before entering.',
    'Example: With ₹10,000 capital and a 2% max risk (₹200), if your stop-loss is 1% away from entry, your position size can be ₹20,000 notional (or ₹10,000 at 2% SL).',
    'risk_reward', 90, 1 FROM c3
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title RETURNING id
),
q1 AS (
  INSERT INTO public.quizzes (lesson_id, title, passing_score, xp_reward, is_bank_assessment)
  SELECT id, 'Bank Readiness: Market & Risk Assessment', 70, 100, TRUE FROM l3
  RETURNING id
)
INSERT INTO public.quiz_questions (quiz_id, question_text, options, correct_option_index, explanation, sort_order)
SELECT id, 'If your virtual capital is ₹10,000 and you follow the 2% risk rule, what is the maximum amount you should risk on one trade?',
  '["₹200", "₹1,000", "₹2,000", "₹5,000"]'::JSONB, 0, '2% of ₹10,000 is ₹200. Keeping per-trade risk small protects you from a losing streak.', 1 FROM q1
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
  ('millionaire', 'Virtual Millionaire', 'Reached ₹10,00,000.00 in verified net worth.', 'empire', 'crown', 500, 150),
  ('billionaire', 'Virtual Billionaire', 'Reached ₹1,00,00,00,000.00 in verified net worth.', 'empire', 'gem', 1500, 500),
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
  ('platform_announcement', 'Welcome to TRADEVERSE Season 1: India Financial Simulation', 'Start at ₹0, master the Financial Academy, qualify for Tradeverse Bank credit, and build your empire.', 'Every player begins on a level playing field with ₹0.00 virtual INR. Complete Academy lessons, pass the Bank Readiness Assessment, unlock your first virtual loan, and trade XAUINR with disciplined risk management.', TRUE, 'Tradeverse Platform Team'),
  ('market_news', 'Gold (XAUINR) Holds Firm Amid Global Macro Watch', 'Simulated domestic gold prices consolidate near ₹78,450 per 10g ahead of key central bank commentary.', 'Traders are watching support near ₹77,800 and resistance around ₹79,100. Practice identifying key levels on the 15m and 1h charts before placing orders.', TRUE, 'Tradeverse Simulation Desk'),
  ('empire_news', 'BKC & Indiranagar Commercial Properties Now Open', 'Eligible players with established credit scores can now acquire commercial real estate in the Empire Marketplace.', 'Build recurring virtual cashflow by pairing commercial offices with high-reputation businesses.', TRUE, 'Tradeverse Empire Gazette');

INSERT INTO public.market_events (event_type, title, scenario_description, is_fictional, source_label, learning_outcome, impact_direction) VALUES
  ('Interest-rate announcement', 'RBI Monetary Policy Hold Scenario', 'The central bank keeps the policy repo rate unchanged while noting sticky food inflation. Bond yields steady and INR remains range-bound.', TRUE, 'Simulated Educational Scenario', 'Learn how rate expectations influence USDINR and domestic Gold (XAUINR) pricing.', 'neutral'),
  ('Market volatility scenario', 'Global Safe-Haven Spike', 'Unexpected geopolitical headlines trigger a sharp intraday bid in Gold (XAUINR) with widened spreads.', TRUE, 'Simulated Educational Scenario', 'Practice adjusting position size down when volatility and spreads widen.', 'bullish');

INSERT INTO public.clubs (slug, name, description) VALUES
  ('gold-traders-club', 'Gold Traders Club', 'Focused on XAUINR price action, macro drivers, and disciplined risk management.'),
  ('beginner-traders', 'Beginner Traders', 'A supportive space for newcomers starting at ₹0 to ask questions and share lessons.'),
  ('technical-analysis-club', 'Technical Analysis Club', 'Clean candlestick structure, support/resistance, and multi-timeframe setups.'),
  ('empire-builders', 'Empire Builders', 'Strategies for scaling virtual businesses, properties, and net worth.')
ON CONFLICT (slug) DO NOTHING;

WITH s1 AS (
  INSERT INTO public.seasons (name, starts_at, ends_at, status)
  VALUES ('Season 1: Genesis', NOW() - INTERVAL '3 days', NOW() + INTERVAL '27 days', 'active')
  RETURNING id
)
INSERT INTO public.competitions (season_id, title, description, competition_type, asset_symbol, starting_capital_inr, ranking_metric, rewards_summary, starts_at, ends_at, status)
SELECT id, 'Weekly XAUINR Risk-Adjusted Challenge', 'Trade Gold (XAUINR) with strict stop-loss discipline. Ranked by risk-adjusted return and low drawdown.', 'weekly_trading', 'XAUINR', 50000.00, 'risk_adjusted_return', '500 XP + Championship Badge + ₹25,000 Virtual Prize', NOW() - INTERVAL '1 day', NOW() + INTERVAL '6 days', 'active' FROM s1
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
