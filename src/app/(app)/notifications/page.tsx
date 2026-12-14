import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { NotificationsClient } from "@/components/social/NotificationsClient";

export default async function NotificationsPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const { data: notifications } = await admin
    .from("notifications")
    .select("*")
    .eq("user_id", snapshot.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Notifications</h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Centralized alerts for banking, trading, social activity, and platform announcements.
        </p>
      </div>

      <NotificationsClient notifications={notifications ?? []} />
    </div>
  );
}
