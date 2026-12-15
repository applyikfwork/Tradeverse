import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, ContextDisclaimer } from "@/components/ui/StateViews";
import { formatDateTimeIN, formatINR } from "@/lib/format";

export default async function WalletPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const { data: transactions } = await admin
    .from("ledger_transactions")
    .select("*")
    .eq("user_id", snapshot.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const txList = transactions ?? [];

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const monthlyCredits = txList
    .filter(
      (t) =>
        new Date(t.created_at) >= monthStart &&
        Number(t.resulting_balance) >= Number(t.previous_balance)
    )
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const monthlyDebits = txList
    .filter(
      (t) =>
        new Date(t.created_at) >= monthStart &&
        Number(t.resulting_balance) < Number(t.previous_balance)
    )
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">
          Central Wallet & Financial Ledger
        </h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Immutable double-entry virtual INR ledger connected across Banking, Trading, Academy, and Empire.
        </p>
      </div>
      <ContextDisclaimer text="Virtual balance only. No real money is held or transferred." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="text-xs font-medium text-[#687386]">Available Balance</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#172033] mt-1">
            {formatINR(snapshot.wallet.available_balance)}
          </div>
          <div className="text-[11px] text-[#687386] mt-1">Spendable virtual INR</div>
        </Card>

        <Card className="p-5">
          <div className="text-xs font-medium text-[#687386]">Trading Margin Used</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#315FE8] mt-1">
            {formatINR(snapshot.trading.used_margin)}
          </div>
          <div className="text-[11px] text-[#687386] mt-1">
            {snapshot.trading.open_positions_count} open position(s)
          </div>
        </Card>

        <Card className="p-5">
          <div className="text-xs font-medium text-[#687386]">Outstanding Liabilities</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#DC4848] mt-1">
            {formatINR(snapshot.bank.outstanding_debt)}
          </div>
          <div className="text-[11px] text-[#687386] mt-1">
            {snapshot.bank.active_loans_count} active virtual loan(s)
          </div>
        </Card>

        <Card className="p-5">
          <div className="text-xs font-medium text-[#687386]">Monthly Summary</div>
          <div className="text-sm font-mono tabular-nums text-[#159B62] mt-1">
            + {formatINR(monthlyCredits)}
          </div>
          <div className="text-sm font-mono tabular-nums text-[#DC4848]">
            - {formatINR(monthlyDebits)}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Immutable Ledger Transactions"
          subtitle="Every virtual INR movement is recorded server-side with before/after balances"
        />
        {txList.length === 0 ? (
          <EmptyState
            title="No ledger transactions yet"
            description="Your wallet starts at ₹0.00. Complete Academy lessons and apply for your first Tradeverse Bank loan to begin."
          />
        ) : (
          <div className="tv-table-wrap">
            <table>
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-[#687386]">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Resulting Balance</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAF0] text-sm">
                {txList.map((tx) => {
                  const isCredit =
                    Number(tx.resulting_balance) >= Number(tx.previous_balance);
                  return (
                    <tr key={tx.id} className="hover:bg-[#F7F9FC]">
                      <td className="px-5 py-3 text-xs text-[#687386] whitespace-nowrap">
                        {formatDateTimeIN(tx.created_at)}
                      </td>
                      <td className="px-5 py-3">
                        <span className="px-2 py-0.5 rounded-lg bg-[#F1F4F9] text-[11px] font-medium text-[#172033]">
                          {String(tx.tx_type).replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#172033]">
                        {tx.description}
                        <span className="ml-2 text-[10px] text-[#687386]">
                          [SIM]
                        </span>
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          isCredit ? "text-[#159B62]" : "text-[#DC4848]"
                        }`}
                      >
                        {isCredit ? "+" : "-"}
                        {formatINR(tx.amount)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-xs text-[#172033] whitespace-nowrap">
                        {formatINR(tx.resulting_balance)}
                      </td>
                      <td className="px-5 py-3">
                        <span className="px-2 py-0.5 rounded-full bg-[#159B62]/10 text-[#159B62] text-[11px] font-semibold">
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
