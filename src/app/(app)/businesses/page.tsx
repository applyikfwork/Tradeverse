import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { BusinessesClient } from "@/components/empire/BusinessesClient";
import { ContextDisclaimer } from "@/components/ui/StateViews";

export default async function BusinessesPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const { data: businesses } = await admin
    .from("businesses")
    .select("*")
    .eq("user_id", snapshot.userId)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">
          Virtual Business Management
        </h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Settle 6-hour operating cycles with auditable revenue and expense ledger entries.
        </p>
      </div>
      <ContextDisclaimer text="All assets, valuations, revenue and ownership are fictional game data." />

      <BusinessesClient businesses={businesses ?? []} />
    </div>
  );
}
