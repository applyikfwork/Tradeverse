import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { CompetitionsClient } from "@/components/social/CompetitionsClient";
import { ContextDisclaimer } from "@/components/ui/StateViews";

export default async function CompetitionsPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [compRes, myEntriesRes] = await Promise.all([
    admin
      .from("competitions")
      .select("*")
      .order("starts_at", { ascending: false }),
    admin
      .from("competition_participants")
      .select("competition_id")
      .eq("user_id", snapshot.userId),
  ]);

  const joinedIds = new Set(
    (myEntriesRes.data ?? []).map((e) => e.competition_id)
  );
  const items = (compRes.data ?? []).map((c) => ({
    ...c,
    joined: joinedIds.has(c.id),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">
          Competitions & Seasons
        </h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Fair, objective skill challenges with identical starting conditions and verified metrics.
        </p>
      </div>
      <ContextDisclaimer text="Rankings reflect in-game statistics only and do not represent real-world wealth." />

      <CompetitionsClient competitions={items} />
    </div>
  );
}
