"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Shield } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { formatDateTimeIN, formatINR } from "@/lib/format";

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  account_status: string;
  created_at: string;
}

interface AuditLogRow {
  id: string;
  action: string;
  target_type: string | null;
  reason: string;
  created_at: string;
}

export function AdminClient({
  users,
  auditLogs,
  roles,
}: {
  users: UserRow[];
  auditLogs: AuditLogRow[];
  roles: string[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(users[0]?.id ?? "");
  const [adjAmount, setAdjAmount] = useState(1000);
  const [adjDirection, setAdjDirection] = useState<"credit" | "debit">("credit");
  const [adjReason, setAdjReason] = useState("");

  // Mission creation
  const [mCode, setMCode] = useState("");
  const [mTitle, setMTitle] = useState("");
  const [mDesc, setMDesc] = useState("");
  const [mXp, setMXp] = useState(100);
  const [mInr, setMInr] = useState(500);

  // Asset creation
  const [aSymbol, setASymbol] = useState("");
  const [aName, setAName] = useState("");
  const [aPrice, setAPrice] = useState(1000);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredUsers = users.filter(
    (u) =>
      !search.trim() ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.display_name.toLowerCase().includes(search.toLowerCase())
  );

  async function runAdminAction(body: Record<string, unknown>, okMsg: string) {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Admin action failed");
        return;
      }
      setSuccess(okMsg);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#C99B36]/15 text-[#9A741E] text-xs font-bold">
          <Shield className="h-3.5 w-3.5" /> Active Roles: {roles.join(", ")}
        </span>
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

      <div className="grid lg:grid-cols-2 gap-5">
        {/* User Management */}
        <Card>
          <CardHeader
            title="User Management"
            subtitle="Search players and manage account status (all actions audited)"
            action={
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search username..."
                className="px-3 py-1.5 rounded-xl border border-[#E6EAF0] text-xs"
              />
            }
          />
          <div className="divide-y divide-[#E6EAF0] max-h-80 overflow-y-auto">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#172033]">
                    {u.display_name}{" "}
                    <span className="text-[#687386]">@{u.username}</span>
                  </div>
                  <div className="text-[11px] text-[#687386]">
                    Status: <strong>{u.account_status}</strong>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAdminAction(
                        {
                          action: "set_user_status",
                          target_user_id: u.id,
                          account_status:
                            u.account_status === "active"
                              ? "suspended"
                              : "active",
                          reason: "Admin status toggle from Control Centre",
                        },
                        `Updated status for @${u.username}`
                      )
                    }
                    className="px-2.5 py-1 rounded-lg border border-[#E6EAF0] hover:border-[#315FE8] font-semibold"
                  >
                    {u.account_status === "active" ? "Suspend" : "Restore"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Compensating Ledger Adjustment */}
        <Card>
          <CardHeader
            title="Audited Ledger Adjustment"
            subtitle="Requires reason & writes immutable compensating transaction"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAdminAction(
                {
                  action: "adjust_ledger",
                  target_user_id: selectedUserId,
                  amount: Number(adjAmount),
                  direction: adjDirection,
                  reason: adjReason,
                },
                "Compensating ledger adjustment recorded."
              );
            }}
            className="p-5 space-y-3 text-xs"
          >
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6EAF0] bg-white"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  @{u.username} ({u.display_name})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={adjDirection}
                onChange={(e) =>
                  setAdjDirection(e.target.value as "credit" | "debit")
                }
                className="px-3 py-2 rounded-xl border border-[#E6EAF0] bg-white"
              >
                <option value="credit">Credit (+ INR)</option>
                <option value="debit">Debit (- INR)</option>
              </select>
              <input
                type="number"
                min={1}
                value={adjAmount}
                onChange={(e) => setAdjAmount(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-[#E6EAF0] font-mono"
              />
            </div>
            <input
              type="text"
              required
              minLength={5}
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Mandatory audit reason (min 5 chars)..."
              className="w-full px-3 py-2 rounded-xl border border-[#E6EAF0]"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#172033] hover:bg-[#315FE8] text-white font-semibold"
            >
              Submit Audited Adjustment ({formatINR(adjAmount)})
            </button>
          </form>
        </Card>

        {/* Add Mission (Journey 10) */}
        <Card>
          <CardHeader
            title="Create New Mission"
            subtitle="Add missions dynamically without changing code"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAdminAction(
                {
                  action: "create_mission",
                  code: mCode,
                  title: mTitle,
                  description: mDesc,
                  mission_type: "trading",
                  requirement_type: "trades_executed",
                  requirement_target: 1,
                  xp_reward: Number(mXp),
                  inr_reward: Number(mInr),
                },
                `Mission "${mTitle}" published.`
              );
            }}
            className="p-5 space-y-3 text-xs"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={mCode}
                onChange={(e) => setMCode(e.target.value)}
                placeholder="Code (e.g. m_gold_pro)"
                className="px-3 py-2 rounded-xl border border-[#E6EAF0]"
              />
              <input
                required
                value={mTitle}
                onChange={(e) => setMTitle(e.target.value)}
                placeholder="Mission Title"
                className="px-3 py-2 rounded-xl border border-[#E6EAF0]"
              />
            </div>
            <input
              required
              value={mDesc}
              onChange={(e) => setMDesc(e.target.value)}
              placeholder="Mission description..."
              className="w-full px-3 py-2 rounded-xl border border-[#E6EAF0]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={mXp}
                onChange={(e) => setMXp(Number(e.target.value))}
                placeholder="XP Reward"
                className="px-3 py-2 rounded-xl border border-[#E6EAF0] font-mono"
              />
              <input
                type="number"
                value={mInr}
                onChange={(e) => setMInr(Number(e.target.value))}
                placeholder="INR Reward"
                className="px-3 py-2 rounded-xl border border-[#E6EAF0] font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#315FE8] text-white font-semibold"
            >
              Publish Mission
            </button>
          </form>
        </Card>

        {/* Add Trading Asset (Journey 10) */}
        <Card>
          <CardHeader
            title="Register New Trading Asset"
            subtitle="Add INR-denominated instruments to Trading Arena"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAdminAction(
                {
                  action: "create_asset",
                  symbol: aSymbol,
                  name: aName,
                  asset_class: "equity",
                  current_price: Number(aPrice),
                },
                `Asset ${aSymbol.toUpperCase()} added to Trading Arena.`
              );
            }}
            className="p-5 space-y-3 text-xs"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={aSymbol}
                onChange={(e) => setASymbol(e.target.value)}
                placeholder="Symbol (e.g. TCS)"
                className="px-3 py-2 rounded-xl border border-[#E6EAF0]"
              />
              <input
                required
                value={aName}
                onChange={(e) => setAName(e.target.value)}
                placeholder="Name (e.g. TCS Sim)"
                className="px-3 py-2 rounded-xl border border-[#E6EAF0]"
              />
            </div>
            <input
              type="number"
              min={1}
              step="0.01"
              value={aPrice}
              onChange={(e) => setAPrice(Number(e.target.value))}
              placeholder="Initial Price (INR)"
              className="w-full px-3 py-2 rounded-xl border border-[#E6EAF0] font-mono"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#315FE8] text-white font-semibold"
            >
              Add Trading Asset
            </button>
          </form>
        </Card>
      </div>

      {/* Audit Logs */}
      <Card>
        <CardHeader
          title="Admin Audit Logs"
          subtitle="Immutable record of all administrative actions"
        />
        <div className="tv-table-wrap">
          <table>
            <thead>
              <tr className="text-left text-[11px] font-semibold uppercase text-[#687386]">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Target</th>
                <th className="px-5 py-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EAF0] text-xs">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 text-[#687386] whitespace-nowrap">
                    {formatDateTimeIN(log.created_at)}
                  </td>
                  <td className="px-5 py-3 font-semibold text-[#172033]">
                    {log.action}
                  </td>
                  <td className="px-5 py-3 text-[#687386]">
                    {log.target_type ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-[#172033]">{log.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
