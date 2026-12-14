export const APP_NAME = "TRADEVERSE";
export const APP_TAGLINE = "Trade. Learn. Build. Connect. Dominate.";

// Non-negotiable product rules: India-first, INR-only, ₹0 start
export const DEFAULT_COUNTRY = "India";
export const DEFAULT_CURRENCY = "INR";
export const STARTING_BALANCE_INR = 0;

// Super-admin email for initial secure bootstrap (password set via Supabase Auth)
export const SUPER_ADMIN_EMAIL = "xyzapplywork@gmail.com";

export const SIMULATION_BADGE_TEXT =
  "Virtual Simulation — No real money, deposits, or live brokerage execution.";

export const EXPERIENCE_LEVELS = [
  { value: "beginner", label: "Beginner (New to Markets)" },
  { value: "intermediate", label: "Intermediate (Knows Charts & Risk)" },
  { value: "advanced", label: "Advanced (Active Strategy Builder)" },
] as const;

export const MARKET_INTERESTS = [
  "Gold (XAUINR)",
  "Silver (XAGINR)",
  "Indian Equities",
  "Indices (NIFTY / BANKNIFTY)",
  "Forex Pairs",
  "Macroeconomics & Policy",
] as const;

export function getCreditCategory(score: number | null | undefined): string {
  if (score === null || score === undefined || score <= 0) return "Not Established";
  if (score >= 850) return "Exceptional";
  if (score >= 750) return "Prime";
  if (score >= 650) return "Good";
  if (score >= 500) return "Fair";
  return "Building";
}

export function getPlayerTitleFromReputation(rep: number): string {
  if (rep >= 5000) return "Community Legend";
  if (rep >= 2000) return "Expert";
  if (rep >= 750) return "Analyst";
  if (rep >= 200) return "Contributor";
  return "Newcomer";
}

export function getLevelFromXP(xp: number): {
  level: number;
  currentLevelXP: number;
  nextLevelXP: number;
  progressPercent: number;
} {
  // Progressive XP curve: level n requires 250 * n * (n - 1) total XP
  let level = 1;
  while (250 * (level + 1) * level <= xp) {
    level++;
  }
  const currentThreshold = 250 * level * (level - 1);
  const nextThreshold = 250 * (level + 1) * level;
  const span = nextThreshold - currentThreshold;
  const progress = span > 0 ? ((xp - currentThreshold) / span) * 100 : 0;
  return {
    level,
    currentLevelXP: xp - currentThreshold,
    nextLevelXP: span,
    progressPercent: Math.min(100, Math.max(0, Math.round(progress))),
  };
}
