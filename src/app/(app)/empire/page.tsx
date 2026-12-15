import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, Briefcase, ShoppingBag } from "lucide-react";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, ContextDisclaimer } from "@/components/ui/StateViews";
import { formatDateIN, formatINR } from "@/lib/format";

export default async function EmpirePage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [propertiesRes, businessesRes, assetsRes] = await Promise.all([
    admin.from("properties").select("*").eq("user_id", snapshot.userId),
    admin.from("businesses").select("*").eq("user_id", snapshot.userId),
    admin
      .from("player_assets")
      .select("*, asset_catalog(name, catalog_type, category)")
      .eq("user_id", snapshot.userId),
  ]);

  const properties = propertiesRes.data ?? [];
  const businesses = businessesRes.data ?? [];
  const assets = assetsRes.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#172033]">
            Empire & Properties
          </h1>
          <p className="text-sm text-[#687386] mt-0.5">
            Track your virtual Indian real estate, businesses, and total empire valuation.
          </p>
        </div>
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] text-white text-xs font-semibold"
        >
          <ShoppingBag className="h-4 w-4" /> Browse Marketplace
        </Link>
      </div>
      <ContextDisclaimer text="All assets, valuations, revenue and ownership are fictional game data." />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Total Empire Value</div>
          <div className="text-2xl font-bold font-mono text-[#C99B36] mt-1">
            {formatINR(snapshot.empire.total_empire_value)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Properties Owned</div>
          <div className="text-2xl font-bold font-mono text-[#172033] mt-1">
            {properties.length}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Active Businesses</div>
          <div className="text-2xl font-bold font-mono text-[#172033] mt-1">
            {businesses.length}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Total Assets</div>
          <div className="text-2xl font-bold font-mono text-[#315FE8] mt-1">
            {assets.length}
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader
            title="Owned Properties"
            subtitle="Indian commercial & residential virtual real estate"
          />
          {properties.length === 0 ? (
            <EmptyState
              title="No properties owned yet"
              description="Visit the Marketplace to acquire your first Mumbai studio or Bengaluru office."
              action={
                <Link
                  href="/marketplace"
                  className="px-4 py-2 rounded-xl bg-[#315FE8] text-white text-xs font-semibold"
                >
                  Open Marketplace
                </Link>
              }
            />
          ) : (
            <div className="p-4 space-y-3">
              {properties.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <Building2 className="h-5 w-5 text-[#C99B36]" />
                    <div>
                      <div className="font-semibold text-sm text-[#172033]">
                        {p.name}
                      </div>
                      <div className="text-xs text-[#687386]">
                        {p.category} • Level {p.upgrade_level} • Acquired{" "}
                        {formatDateIN(p.purchased_at)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-sm font-bold text-[#172033]">
                      {formatINR(p.current_valuation)}
                    </div>
                    <div className="text-[11px] text-[#159B62]">
                      +{formatINR(p.income_potential)}/cycle
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Owned Businesses"
            subtitle="Manage operating cycles in the Businesses tab"
            action={
              <Link
                href="/businesses"
                className="text-xs font-semibold text-[#315FE8]"
              >
                Manage
              </Link>
            }
          />
          {businesses.length === 0 ? (
            <EmptyState
              title="No businesses established"
              description="Launch a Cafe, Retail Store, or Tech Firm from the Marketplace."
            />
          ) : (
            <div className="p-4 space-y-3">
              {businesses.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <Briefcase className="h-5 w-5 text-[#315FE8]" />
                    <div>
                      <div className="font-semibold text-sm text-[#172033]">
                        {b.name}
                      </div>
                      <div className="text-xs text-[#687386]">
                        {b.business_type} • Rep {b.reputation_score}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-sm font-bold text-[#172033]">
                      {formatINR(b.purchase_cost)}
                    </div>
                    <div className="text-[11px] text-[#159B62]">
                      Net +{formatINR(Number(b.base_revenue) - Number(b.operating_cost))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
