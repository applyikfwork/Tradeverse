import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { MarketplaceClient } from "@/components/empire/MarketplaceClient";

export default async function MarketplacePage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const { data: items } = await admin
    .from("asset_catalog")
    .select("*")
    .eq("is_active", true)
    .order("purchase_price", { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">
          TRADEVERSE Marketplace
        </h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Acquire virtual properties, businesses, trading equipment, and cosmetics using your Central Wallet.
        </p>
      </div>

      <MarketplaceClient
        items={items ?? []}
        walletBalance={snapshot.wallet.available_balance}
        playerLevel={snapshot.progression.level}
        creditScore={snapshot.bank.credit_score}
      />
    </div>
  );
}
