import { redirect } from "next/navigation";
import { Brain, Lock, ShieldCheck } from "lucide-react";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";

export default async function PsychologyPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [positionsRes, journalsRes] = await Promise.all([
    admin
      .from("trading_positions")
      .select("id, margin_inr, stop_loss, take_profit, realized_pnl, status, opened_at")
      .eq("user_id", snapshot.userId)
      .order("opened_at", { ascending: true })
      .limit(100),
    admin
      .from("trading_journals")
      .select("emotional_state")
      .eq("user_id", snapshot.userId),
  ]);

  const positions = positionsRes.data ?? [];
  const withStopLoss = positions.filter((p) => p.stop_loss !== null).length;
  const slDiscipline =
    positions.length > 0 ? Math.round((withStopLoss / positions.length) * 100) : 100;

  let revengeCount = 0;
  for (let i = 1; i < positions.length; i++) {
    const prev = positions[i - 1];
    const curr = positions[i];
    if (
      Number(prev.realized_pnl ?? 0) < 0 &&
      Number(curr.margin_inr) > Number(prev.margin_inr) * 1.25
    ) {
      revengeCount++;
    }
  }

  const emotionCounts: Record<string, number> = {};
  for (const j of journalsRes.data ?? []) {
    const k = j.emotional_state || "calm";
    emotionCounts[k] = (emotionCounts[k] ?? 0) + 1;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">
            Trading Psychology & Behavioural Analytics
          </h1>
          <p className="text-sm text-[#687386] mt-0.5">
            Educational observations on your simulated risk discipline and trading habits.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6EAF0] text-xs font-semibold text-[#687386]">
          <Lock className="h-3.5 w-3.5 text-[#315FE8]" /> Private to You
        </span>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Stop-Loss Discipline</div>
          <div className="text-2xl font-bold font-mono text-[#159B62] mt-1">
            {slDiscipline}%
          </div>
          <div className="text-[11px] text-[#687386] mt-1">
            {withStopLoss} of {positions.length} trades had a Stop Loss
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Size Escalation After Loss</div>
          <div className="text-2xl font-bold font-mono text-[#172033] mt-1">
            {revengeCount}
          </div>
          <div className="text-[11px] text-[#687386] mt-1">
            Trades &gt;25% larger immediately after a losing trade
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Journaled Sessions</div>
          <div className="text-2xl font-bold font-mono text-[#315FE8] mt-1">
            {(journalsRes.data ?? []).length}
          </div>
          <div className="text-[11px] text-[#687386] mt-1">
            Self-reflection improves consistency
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Educational Observations"
          subtitle="Non-diagnostic pattern summary based on your simulated trades"
        />
        {positions.length === 0 ? (
          <EmptyState
            title="No trading behaviour recorded yet"
            description="Complete a few simulated trades in the Trading Arena to unlock behavioural insights."
          />
        ) : (
          <div className="p-5 space-y-3 text-sm">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
              <ShieldCheck className="h-4 w-4 text-[#159B62] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#172033]">Risk Control Check</div>
                <p className="text-xs text-[#687386] mt-0.5">
                  {slDiscipline >= 80
                    ? "Strong habit: You consistently define a Stop Loss on most simulated trades."
                    : "Tip: Try setting a Stop Loss on every order to keep your per-trade risk under 2%."}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
              <Brain className="h-4 w-4 text-[#315FE8] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#172033]">Reported Emotional States</div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {Object.entries(emotionCounts).map(([k, v]) => (
                    <span
                      key={k}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#E6EAF0] text-xs font-medium capitalize"
                    >
                      {k}: {v}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
