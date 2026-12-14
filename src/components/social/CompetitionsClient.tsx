"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatDateIN, formatINR } from "@/lib/format";

interface Competition {
  id: string;
  title: string;
  description: string;
  competition_type: string;
  asset_symbol: string;
  starting_capital_inr: number;
  ranking_metric: string;
  rewards_summary: string;
  starts_at: string;
  ends_at: string;
  status: string;
  joined: boolean;
}

export function CompetitionsClient({
  competitions,
}: {
  competitions: Competition[];
}) {
  const router = useRouter();
  const [joiningId, setJoiningId] = useState<string | null>(null);

  async function handleJoin(id: string) {
    setJoiningId(id);
    try {
      const res = await fetch("/api/competitions/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competition_id: id }),
      });
      if (res.ok) router.refresh();
    } finally {
      setJoiningId(null);
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {competitions.map((c) => (
        <Card key={c.id} className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-[#C99B36]/15 text-[#9A741E] text-[11px] font-semibold uppercase">
                {c.status}
              </span>
              <span className="text-xs text-[#687386]">
                {formatDateIN(c.starts_at)} – {formatDateIN(c.ends_at)}
              </span>
            </div>
            <div className="flex items-center gap-2 font-bold text-base text-[#172033]">
              <Trophy className="h-4 w-4 text-[#C99B36]" />
              <span>{c.title}</span>
            </div>
            <p className="text-xs text-[#687386]">{c.description}</p>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
                <div className="text-[#687386]">Instrument</div>
                <div className="font-semibold">{c.asset_symbol}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0]">
                <div className="text-[#687386]">Starting Capital</div>
                <div className="font-mono font-semibold">
                  {formatINR(c.starting_capital_inr)}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#159B62] font-medium">
              Rewards: {c.rewards_summary}
            </div>
          </div>

          {c.joined ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#159B62]">
              <CheckCircle2 className="h-4 w-4" /> Registered Participant
            </div>
          ) : (
            <button
              type="button"
              disabled={joiningId === c.id}
              onClick={() => handleJoin(c.id)}
              className="w-full py-2.5 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] text-white text-xs font-semibold"
            >
              {joiningId === c.id ? "Joining..." : "Enter Competition"}
            </button>
          )}
        </Card>
      ))}
    </div>
  );
}
