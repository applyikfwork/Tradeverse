import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { SocialHubClient } from "@/components/social/SocialHubClient";

export default async function SocialPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;
  const sp = await searchParams;

  const admin = createAdminClient();
  const [
    postsRes,
    newsRes,
    profilesRes,
    walletsRes,
    loansRes,
    assetsRes,
    xpRes,
    clubsRes,
    myClubsRes,
  ] = await Promise.all([
    admin
      .from("posts")
      .select("*, profiles(username, display_name)")
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("news_items")
      .select("*")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(20),
    admin
      .from("profiles")
      .select("id, username, display_name")
      .eq("onboarding_completed", true)
      .limit(50),
    admin.from("wallets").select("user_id, available_balance"),
    admin
      .from("loans")
      .select("user_id, outstanding_balance")
      .eq("status", "active"),
    admin.from("player_assets").select("user_id, current_valuation"),
    admin.from("player_xp").select("user_id, current_level"),
    admin.from("clubs").select("*").eq("is_public", true),
    admin
      .from("club_members")
      .select("club_id")
      .eq("user_id", snapshot.userId),
  ]);

  const walletMap = new Map(
    (walletsRes.data ?? []).map((w) => [w.user_id, Number(w.available_balance)])
  );
  const xpMap = new Map(
    (xpRes.data ?? []).map((x) => [x.user_id, Number(x.current_level)])
  );
  const debtMap = new Map<string, number>();
  for (const l of loansRes.data ?? []) {
    debtMap.set(
      l.user_id,
      (debtMap.get(l.user_id) ?? 0) + Number(l.outstanding_balance)
    );
  }
  const empireMap = new Map<string, number>();
  for (const a of assetsRes.data ?? []) {
    empireMap.set(
      a.user_id,
      (empireMap.get(a.user_id) ?? 0) + Number(a.current_valuation)
    );
  }

  const billionaires = (profilesRes.data ?? [])
    .map((p) => {
      const cash = walletMap.get(p.id) ?? 0;
      const emp = empireMap.get(p.id) ?? 0;
      const debt = debtMap.get(p.id) ?? 0;
      return {
        user_id: p.id,
        username: p.username,
        display_name: p.display_name,
        level: xpMap.get(p.id) ?? 1,
        net_worth: cash + emp - debt,
      };
    })
    .sort((a, b) => b.net_worth - a.net_worth)
    .slice(0, 25);

  const joinedSet = new Set((myClubsRes.data ?? []).map((c) => c.club_id));
  const clubs = (clubsRes.data ?? []).map((c) => ({
    ...c,
    joined: joinedSet.has(c.id),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Social Hub</h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Community discussions, News Board, verified Billionaires Board, and Clubs.
        </p>
      </div>

      <SocialHubClient
        initialTab={sp.tab ?? "feed"}
        posts={postsRes.data ?? []}
        news={newsRes.data ?? []}
        billionaires={billionaires}
        clubs={clubs}
      />
    </div>
  );
}
