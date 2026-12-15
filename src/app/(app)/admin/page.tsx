import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card } from "@/components/ui/Card";
import { AdminClient } from "@/components/admin/AdminClient";
import { AdminLegalSection } from "@/components/admin/AdminLegalSection";
import { formatINRCompact } from "@/lib/format";

export default async function AdminPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  if (snapshot.adminRoles.length === 0) {
    redirect("/dashboard");
  }

  const admin = createAdminClient();
  const [
    usersRes,
    walletsRes,
    loansRes,
    tradesCountRes,
    postsCountRes,
    auditRes,
    consentsRes,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, username, display_name, account_status, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    admin.from("wallets").select("available_balance"),
    admin
      .from("loans")
      .select("outstanding_balance")
      .eq("status", "active"),
    admin
      .from("trading_positions")
      .select("id", { count: "exact", head: true }),
    admin.from("posts").select("id", { count: "exact", head: true }),
    admin
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(25),
    admin
      .from("user_legal_consents")
      .select("*")
      .order("consented_at", { ascending: false })
      .limit(25),
  ]);

  const totalCurrency = (walletsRes.data ?? []).reduce(
    (s, w) => s + Number(w.available_balance),
    0
  );
  const totalLoans = (loansRes.data ?? []).reduce(
    (s, l) => s + Number(l.outstanding_balance),
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">
          TRADEVERSE Admin Control Centre
        </h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Role-based governance, financial oversight, content management, and audit logs.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Registered Players</div>
          <div className="text-2xl font-bold font-mono mt-1">
            {(usersRes.data ?? []).length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Virtual INR Circulating</div>
          <div className="text-2xl font-bold font-mono text-[#159B62] mt-1">
            {formatINRCompact(totalCurrency)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Outstanding Loans</div>
          <div className="text-2xl font-bold font-mono text-[#DC4848] mt-1">
            {formatINRCompact(totalLoans)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#687386]">Trades / Posts</div>
          <div className="text-2xl font-bold font-mono text-[#315FE8] mt-1">
            {tradesCountRes.count ?? 0} / {postsCountRes.count ?? 0}
          </div>
        </Card>
      </div>

      <AdminClient
        users={usersRes.data ?? []}
        auditLogs={auditRes.data ?? []}
        roles={snapshot.adminRoles}
      />

      <AdminLegalSection consents={consentsRes.data ?? []} />
    </div>
  );
}
