import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { MissionsClient } from "@/components/missions/MissionsClient";

export default async function MissionsPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [missionsRes, progressRes] = await Promise.all([
    admin.from("missions").select("*").eq("is_active", true),
    admin
      .from("mission_progress")
      .select("*")
      .eq("user_id", snapshot.userId),
  ]);

  const progMap = new Map(
    (progressRes.data ?? []).map((p) => [p.mission_id, p])
  );

  const items = (missionsRes.data ?? []).map((m) => {
    const p = progMap.get(m.id);
    return {
      ...m,
      current_progress: p?.current_progress ?? 0,
      completed: Boolean(p?.completed),
      claimed: Boolean(p?.claimed),
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">
          Missions & Challenges
        </h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Complete structured milestones across Academy, Bank, Trading, Empire, and Social.
        </p>
      </div>

      <MissionsClient missions={items} />
    </div>
  );
}
