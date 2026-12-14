"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, ShoppingBag } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatINR } from "@/lib/format";

interface CatalogItem {
  id: string;
  name: string;
  description: string;
  catalog_type: string;
  category: string;
  purchase_price: number;
  daily_income: number;
  daily_expense: number;
  min_level: number;
  min_credit_score: number;
}

export function MarketplaceClient({
  items,
  walletBalance,
  playerLevel,
  creditScore,
}: {
  items: CatalogItem[];
  walletBalance: number;
  playerLevel: number;
  creditScore: number;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const types = ["all", ...Array.from(new Set(items.map((i) => i.catalog_type)))];

  const filtered = items.filter((item) => {
    const matchType = filter === "all" || item.catalog_type === filter;
    const matchSearch =
      !search.trim() ||
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  async function handleBuy(catalogId: string, name: string) {
    setError(null);
    setSuccess(null);
    setBuyingId(catalogId);
    try {
      const res = await fetch("/api/empire/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalog_id: catalogId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Purchase failed");
        return;
      }
      setSuccess(`Purchased ${name}! Ownership recorded in your Empire.`);
      router.refresh();
    } finally {
      setBuyingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              {t.replaceAll("_", " ")}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search marketplace..."
          className="px-3.5 py-2 rounded-xl border border-[#E6EAF0] bg-white text-xs w-full sm:w-64"
        />
      </div>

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
        {filtered.map((item) => {
          const canAfford = walletBalance >= Number(item.purchase_price);
          const meetsLevel = playerLevel >= item.min_level;
          const meetsCredit = creditScore >= item.min_credit_score;
          const unlocked = meetsLevel && meetsCredit;

          return (
            <Card key={item.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-md bg-[#F1F4F9] text-[11px] font-semibold uppercase text-[#687386]">
                    {item.category}
                  </span>
                  <span className="text-[11px] text-[#687386]">
                    Lv {item.min_level}+ • CS {item.min_credit_score}+
                  </span>
                </div>
                <div className="flex items-center gap-2 font-bold text-sm text-[#172033]">
                  <ShoppingBag className="h-4 w-4 text-[#C99B36]" />
                  <span>{item.name}</span>
                </div>
                <p className="text-xs text-[#687386]">{item.description}</p>
                {Number(item.daily_income) > 0 ? (
                  <div className="text-xs text-[#159B62] font-medium">
                    Est. Cycle Revenue: {formatINR(item.daily_income)} (Exp:{" "}
                    {formatINR(item.daily_expense)})
                  </div>
                ) : null}
              </div>

              <div className="pt-3 border-t border-[#E6EAF0] flex items-center justify-between gap-3">
                <div className="font-mono font-bold text-sm text-[#172033]">
                  {formatINR(item.purchase_price)}
                </div>
                <button
                  type="button"
                  disabled={!unlocked || !canAfford || buyingId === item.id}
                  onClick={() => handleBuy(item.id, item.name)}
                  className="px-4 py-2 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {buyingId === item.id
                    ? "Buying..."
                    : !unlocked
                    ? "Locked"
                    : !canAfford
                    ? "Insufficient ₹"
                    : "Purchase"}
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
