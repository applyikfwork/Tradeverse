import { cache } from "react";
import { getServerDbClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getCreditCategory, getLevelFromXP } from "@/lib/constants";

export interface PlayerSnapshot {
  userId: string;
  email: string | null;
  profile: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    bio: string;
    country: string;
    currency: string;
    experience_level: string;
    market_interests: string[];
    onboarding_completed: boolean;
    account_status: string;
    is_public: boolean;
    is_verified: boolean;
    created_at: string;
  };
  wallet: {
    id: string;
    available_balance: number;
    reserved_balance: number;
    currency: string;
  };
  bank: {
    account_number: string;
    savings_balance: number;
    emergency_reserve: number;
    credit_score: number;
    credit_category: string;
    outstanding_debt: number;
    active_loans_count: number;
  };
  trading: {
    allocated_balance: number;
    used_margin: number;
    realized_pnl: number;
    open_positions_count: number;
    total_trades: number;
    winning_trades: number;
    losing_trades: number;
    net_pnl: number;
  };
  empire: {
    total_empire_value: number;
    properties_count: number;
    businesses_count: number;
    assets_count: number;
  };
  progression: {
    total_xp: number;
    level: number;
    current_level_xp: number;
    next_level_xp: number;
    progress_percent: number;
    reputation_score: number;
    current_title: string;
  };
  netWorth: number;
  unreadNotifications: number;
  adminRoles: string[];
}

export async function ensurePlayerInitialized(
  userId: string,
  email?: string | null
) {
  const db = await getServerDbClient();
  const { error } = await db.rpc("initialize_player", {
    p_user_id: userId,
    p_email: email ?? null,
  });
  if (error) {
    throw new Error(`Failed to initialize player: ${error.message}`);
  }
}

export const getAuthenticatedPlayer = cache(async (): Promise<{
  snapshot: PlayerSnapshot;
} | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = await getServerDbClient();

  // Fast-path: check if profile already exists before calling initialize_player RPC
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (!existingProfile) {
    await ensurePlayerInitialized(user.id, user.email);
  }

  const [
    profileRes,
    walletRes,
    bankRes,
    creditRes,
    loansRes,
    tradingAcctRes,
    tradingAnalyticsRes,
    openPosRes,
    propertiesRes,
    businessesRes,
    assetsRes,
    xpRes,
    repRes,
    notifRes,
    rolesRes,
  ] = await Promise.all([
    admin.from("profiles").select("*").eq("id", user.id).single(),
    admin.from("wallets").select("*").eq("user_id", user.id).single(),
    admin.from("bank_accounts").select("*").eq("user_id", user.id).single(),
    admin.from("credit_scores").select("*").eq("user_id", user.id).single(),
    admin
      .from("loans")
      .select("outstanding_balance")
      .eq("user_id", user.id)
      .eq("status", "active"),
    admin.from("trading_accounts").select("*").eq("user_id", user.id).single(),
    admin.from("trading_analytics").select("*").eq("user_id", user.id).single(),
    admin
      .from("trading_positions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "open"),
    admin
      .from("properties")
      .select("current_valuation")
      .eq("user_id", user.id),
    admin
      .from("businesses")
      .select("purchase_cost")
      .eq("user_id", user.id),
    admin
      .from("player_assets")
      .select("current_valuation")
      .eq("user_id", user.id),
    admin.from("player_xp").select("*").eq("user_id", user.id).single(),
    admin.from("player_reputation").select("*").eq("user_id", user.id).single(),
    admin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false),
    admin.from("user_roles").select("role").eq("user_id", user.id),
  ]);

  const profile = profileRes.data;
  const wallet = walletRes.data;
  const bank = bankRes.data;
  const credit = creditRes.data;
  const tradingAcct = tradingAcctRes.data;
  const analytics = tradingAnalyticsRes.data;
  const xpRow = xpRes.data;
  const repRow = repRes.data;

  const availableBalance = Number(wallet?.available_balance ?? 0);
  const reservedBalance = Number(wallet?.reserved_balance ?? 0);
  const savingsBalance = Number(bank?.savings_balance ?? 0);
  const emergencyReserve = Number(bank?.emergency_reserve ?? 0);
  const outstandingDebt = (loansRes.data ?? []).reduce(
    (acc, row) => acc + Number(row.outstanding_balance ?? 0),
    0
  );
  const usedMargin = Number(tradingAcct?.used_margin ?? 0);
  const allocatedBalance = Number(tradingAcct?.allocated_balance ?? 0);

  const propertiesVal = (propertiesRes.data ?? []).reduce(
    (acc, r) => acc + Number(r.current_valuation ?? 0),
    0
  );
  const businessesVal = (businessesRes.data ?? []).reduce(
    (acc, r) => acc + Number(r.purchase_cost ?? 0),
    0
  );
  const totalAssetsVal = (assetsRes.data ?? []).reduce(
    (acc, r) => acc + Number(r.current_valuation ?? 0),
    0
  );
  const totalEmpireValue =
    totalAssetsVal > 0 ? totalAssetsVal : propertiesVal + businessesVal;

  const netWorth =
    availableBalance +
    reservedBalance +
    savingsBalance +
    emergencyReserve +
    usedMargin +
    totalEmpireValue -
    outstandingDebt;

  const totalXp = Number(xpRow?.total_xp ?? 0);
  const levelInfo = getLevelFromXP(totalXp);
  const creditScore = Number(credit?.score ?? 0);

  return {
    snapshot: {
      userId: user.id,
      email: user.email ?? null,
      profile: {
        username: profile?.username ?? "trader",
        display_name: profile?.display_name ?? "New Trader",
        avatar_url: profile?.avatar_url ?? null,
        bio: profile?.bio ?? "",
        country: profile?.country ?? "India",
        currency: profile?.currency ?? "INR",
        experience_level: profile?.experience_level ?? "beginner",
        market_interests: profile?.market_interests ?? [],
        onboarding_completed: Boolean(profile?.onboarding_completed),
        account_status: profile?.account_status ?? "active",
        is_public: Boolean(profile?.is_public ?? true),
        is_verified: Boolean(profile?.is_verified ?? false),
        created_at: profile?.created_at ?? new Date().toISOString(),
      },
      wallet: {
        id: wallet?.id ?? "",
        available_balance: availableBalance,
        reserved_balance: reservedBalance,
        currency: "INR",
      },
      bank: {
        account_number: bank?.account_number ?? "TVB-PENDING",
        savings_balance: savingsBalance,
        emergency_reserve: emergencyReserve,
        credit_score: creditScore,
        credit_category: getCreditCategory(creditScore),
        outstanding_debt: outstandingDebt,
        active_loans_count: (loansRes.data ?? []).length,
      },
      trading: {
        allocated_balance: allocatedBalance,
        used_margin: usedMargin,
        realized_pnl: Number(tradingAcct?.realized_pnl ?? 0),
        open_positions_count: openPosRes.count ?? 0,
        total_trades: Number(analytics?.total_trades ?? 0),
        winning_trades: Number(analytics?.winning_trades ?? 0),
        losing_trades: Number(analytics?.losing_trades ?? 0),
        net_pnl: Number(analytics?.net_pnl ?? 0),
      },
      empire: {
        total_empire_value: totalEmpireValue,
        properties_count: (propertiesRes.data ?? []).length,
        businesses_count: (businessesRes.data ?? []).length,
        assets_count: (assetsRes.data ?? []).length,
      },
      progression: {
        total_xp: totalXp,
        level: levelInfo.level,
        current_level_xp: levelInfo.currentLevelXP,
        next_level_xp: levelInfo.nextLevelXP,
        progress_percent: levelInfo.progressPercent,
        reputation_score: Number(repRow?.reputation_score ?? 0),
        current_title: repRow?.current_title ?? "Newcomer",
      },
      netWorth,
      unreadNotifications: notifRes.count ?? 0,
      adminRoles: (rolesRes.data ?? []).map((r) => String(r.role)),
    },
  };
});
