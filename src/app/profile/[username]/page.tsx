import { notFound } from "next/navigation";
import { Award, Building2, Calendar, ShieldCheck, TrendingUp } from "lucide-react";

export const dynamic = "force-dynamic";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import { formatDateIN } from "@/lib/format";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const admin = createAdminClient();

  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();

  if (!profile) {
    notFound();
  }

  const [xpRes, repRes, analyticsRes, achievementsRes, journeyRes, postsRes, propertiesRes] =
    await Promise.all([
      admin.from("player_xp").select("*").eq("user_id", profile.id).single(),
      admin
        .from("player_reputation")
        .select("*")
        .eq("user_id", profile.id)
        .single(),
      admin
        .from("trading_analytics")
        .select("*")
        .eq("user_id", profile.id)
        .single(),
      admin
        .from("player_achievements")
        .select("*, achievements(name, description)")
        .eq("user_id", profile.id),
      admin
        .from("financial_journey_events")
        .select("*")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(15),
      admin
        .from("posts")
        .select("*")
        .eq("user_id", profile.id)
        .eq("is_hidden", false)
        .order("created_at", { ascending: false })
        .limit(10),
      admin
        .from("properties")
        .select("id", { count: "exact", head: true })
        .eq("user_id", profile.id),
    ]);

  const a = analyticsRes.data;
  const totalTrades = Number(a?.total_trades ?? 0);
  const winRate =
    totalTrades > 0
      ? Math.round((Number(a?.winning_trades ?? 0) / totalTrades) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-8 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <Card className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-[#315FE8] text-white flex items-center justify-center font-extrabold text-xl">
                {profile.display_name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-[#172033]">
                    {profile.display_name}
                  </h1>
                  {profile.is_verified ? (
                    <ShieldCheck className="h-4 w-4 text-[#315FE8]" />
                  ) : null}
                </div>
                <div className="text-xs text-[#687386]">
                  @{profile.username} • Level {xpRes.data?.current_level ?? 1} •{" "}
                  {repRes.data?.current_title ?? "Newcomer"} • Joined{" "}
                  {formatDateIN(profile.created_at)}
                </div>
                {profile.bio ? (
                  <p className="text-xs text-[#172033] mt-2">{profile.bio}</p>
                ) : null}
              </div>
            </div>
            <div className="text-xs px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] text-[#687386]">
              Virtual Simulation Profile • India (INR)
            </div>
          </div>
        </Card>

        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs text-[#687386]">
              <TrendingUp className="h-4 w-4 text-[#315FE8]" /> Verified Trading
            </div>
            <div className="text-lg font-bold font-mono mt-1">
              {totalTrades} trades • {winRate}% win rate
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs text-[#687386]">
              <Award className="h-4 w-4 text-[#C99B36]" /> Reputation & XP
            </div>
            <div className="text-lg font-bold font-mono mt-1">
              {repRes.data?.reputation_score ?? 0} Rep • {xpRes.data?.total_xp ?? 0} XP
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs text-[#687386]">
              <Building2 className="h-4 w-4 text-[#159B62]" /> Empire Properties
            </div>
            <div className="text-lg font-bold font-mono mt-1">
              {propertiesRes.count ?? 0} owned
            </div>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader
              title="Financial Journey Timeline"
              subtitle="Generated from verified platform event records"
            />
            {(journeyRes.data ?? []).length === 0 ? (
              <EmptyState
                title="Journey just started"
                description="Milestones appear automatically as this player progresses."
              />
            ) : (
              <div className="p-4 space-y-3">
                {(journeyRes.data ?? []).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-3 text-xs border-b border-[#E6EAF0] pb-2.5 last:border-0"
                  >
                    <Calendar className="h-4 w-4 text-[#315FE8] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-[#172033]">
                        {ev.title}
                      </div>
                      <div className="text-[#687386]">{ev.description}</div>
                      <div className="text-[11px] text-[#687386] mt-0.5">
                        {formatDateIN(ev.created_at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Achievements & Public Posts"
              subtitle="Verified virtual badges and community contributions"
            />
            <div className="p-4 space-y-4">
              {(achievementsRes.data ?? []).length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {(achievementsRes.data ?? []).map((pa) => {
                    const ach = Array.isArray(pa.achievements)
                      ? pa.achievements[0]
                      : pa.achievements;
                    return (
                      <span
                        key={pa.id}
                        className="px-2.5 py-1 rounded-xl bg-[#C99B36]/15 text-[#9A741E] text-xs font-semibold"
                      >
                        {ach?.name ?? "Achievement"}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#687386]">No achievements unlocked yet.</p>
              )}

              <div className="divide-y divide-[#E6EAF0]">
                {(postsRes.data ?? []).map((p) => (
                  <div key={p.id} className="py-2.5 text-xs">
                    <div className="text-[#172033]">{p.content}</div>
                    <div className="text-[11px] text-[#687386] mt-1">
                      {formatDateIN(p.created_at)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
