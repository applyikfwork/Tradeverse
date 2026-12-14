"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Target } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatINR } from "@/lib/format";

interface MissionItem {
  id: string;
  title: string;
  description: string;
  mission_type: string;
  requirement_target: number;
  xp_reward: number;
  inr_reward: number;
  current_progress: number;
  completed: boolean;
  claimed: boolean;
}

export function MissionsClient({ missions }: { missions: MissionItem[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<string>("all");
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const types = ["all", ...Array.from(new Set(missions.map((m) => m.mission_type)))];
  const filtered =
    filter === "all"
      ? missions
      : missions.filter((m) => m.mission_type === filter);

  async function handleClaim(missionId: string) {
    setError(null);
    setClaimingId(missionId);
    try {
      const res = await fetch("/api/missions/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mission_id: missionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to claim reward");
        return;
      }
      router.refresh();
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {types.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
              filter === t
                ? "bg-[#315FE8] text-white border-[#315FE8]"
                : "bg-white text-[#687386] border-[#E6EAF0]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error ? (
        <div className="p-3 rounded-xl bg-[#DC4848]/10 text-xs text-[#DC4848] font-medium">
          {error}
        </div>
      ) : null}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((m) => {
          const pct = Math.min(
            100,
            Math.round((m.current_progress / Math.max(1, m.requirement_target)) * 100)
          );
          return (
            <Card key={m.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-md bg-[#F1F4F9] text-[11px] font-semibold uppercase text-[#687386]">
                    {m.mission_type}
                  </span>
                  <span className="text-xs font-bold text-[#159B62]">
                    +{m.xp_reward} XP
                    {Number(m.inr_reward) > 0 ? ` • ${formatINR(m.inr_reward)}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-bold text-sm text-[#172033]">
                  <Target className="h-4 w-4 text-[#315FE8]" />
                  <span>{m.title}</span>
                </div>
                <p className="text-xs text-[#687386]">{m.description}</p>
              </div>

              <div className="space-y-2.5">
                <div className="flex justify-between text-[11px] text-[#687386]">
                  <span>Progress</span>
                  <span className="font-mono font-semibold">
                    {m.current_progress} / {m.requirement_target}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#F1F4F9] overflow-hidden">
                  <div
                    className="h-full bg-[#315FE8] rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {m.claimed ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#159B62]">
                    <CheckCircle2 className="h-4 w-4" /> Reward Claimed
                  </div>
                ) : m.completed ? (
                  <button
                    type="button"
                    disabled={claimingId === m.id}
                    onClick={() => handleClaim(m.id)}
                    className="w-full py-2 rounded-xl bg-[#159B62] hover:bg-[#128452] text-white text-xs font-semibold"
                  >
                    {claimingId === m.id ? "Claiming..." : "Claim Reward"}
                  </button>
                ) : (
                  <div className="text-[11px] text-[#687386]">In progress</div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
