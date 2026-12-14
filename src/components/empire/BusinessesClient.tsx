"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, CheckCircle2, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import { formatDateTimeIN, formatINR } from "@/lib/format";

interface Business {
  id: string;
  name: string;
  business_type: string;
  purchase_cost: number;
  operating_cost: number;
  base_revenue: number;
  upgrade_level: number;
  employee_capacity: number;
  reputation_score: number;
  last_cycle_at: string;
}

export function BusinessesClient({ businesses }: { businesses: Business[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleCollect(businessId: string) {
    setError(null);
    setSuccess(null);
    setBusyId(businessId);
    try {
      const res = await fetch("/api/businesses/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business_id: businessId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to settle business cycle");
        return;
      }
      setSuccess(
        `Operating cycle settled! Net profit of ${formatINR(data.net_profit)} credited to your Central Wallet.`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (businesses.length === 0) {
    return (
      <Card>
        <EmptyState
          title="No virtual businesses yet"
          description="Purchase a Cafe, Retail Store, or Quant Tech Firm from the Marketplace to start generating auditable virtual cashflow."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-[#DC4848]/10 text-xs text-[#DC4848] font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
      {success ? (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-[#159B62]/10 text-xs text-[#159B62] font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      ) : null}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {businesses.map((b) => {
          const gross =
            Number(b.base_revenue) * (1 + (b.upgrade_level - 1) * 0.25);
          const net = gross - Number(b.operating_cost);
          return (
            <Card key={b.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-md bg-[#315FE8]/10 text-[#315FE8] text-[11px] font-semibold">
                    {b.business_type}
                  </span>
                  <span className="text-xs text-[#687386]">
                    Lv {b.upgrade_level}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-bold text-base text-[#172033]">
                  <Briefcase className="h-4 w-4 text-[#315FE8]" />
                  <span>{b.name}</span>
                </div>
                <div className="text-xs text-[#687386] space-y-1 pt-1">
                  <div className="flex justify-between">
                    <span>Gross Revenue / Cycle</span>
                    <span className="font-mono text-[#159B62] font-semibold">
                      {formatINR(gross)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Operating Expense</span>
                    <span className="font-mono text-[#DC4848] font-semibold">
                      -{formatINR(b.operating_cost)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#E6EAF0] pt-1 font-semibold text-[#172033]">
                    <span>Net Profit / Cycle</span>
                    <span className="font-mono">{formatINR(net)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] text-[#687386]">
                  Last settled: {formatDateTimeIN(b.last_cycle_at)}
                </div>
                <button
                  type="button"
                  disabled={busyId === b.id}
                  onClick={() => handleCollect(b.id)}
                  className="w-full py-2 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {busyId === b.id ? "Settling..." : "Settle 6h Operating Cycle"}
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
