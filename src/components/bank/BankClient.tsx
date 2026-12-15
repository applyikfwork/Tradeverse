"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Landmark, ShieldCheck, AlertTriangle } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/StateViews";
import { formatDateIN, formatINR } from "@/lib/format";

interface LoanProduct {
  id: string;
  code: string;
  name: string;
  description: string;
  min_amount: number;
  max_amount: number;
  annual_interest_rate: number;
  duration_days: number;
  installment_count: number;
  min_eligibility_score: number;
  min_credit_score: number;
  min_lessons_completed: number;
  tier_level: number;
}

interface LoanInstallment {
  id: string;
  loan_id: string;
  installment_number: number;
  total_due: number;
  amount_paid: number;
  due_date: string;
  status: string;
}

interface Loan {
  id: string;
  principal_amount: number;
  interest_rate: number;
  total_repayable: number;
  amount_repaid: number;
  outstanding_balance: number;
  status: string;
  disbursed_at: string;
  due_date: string;
  loan_products?: { name: string } | { name: string }[] | null;
}

interface CreditHistoryRow {
  id: string;
  previous_score: number;
  new_score: number;
  change_delta: number;
  reason: string;
  created_at: string;
}

export function BankClient({
  accountNumber,
  walletBalance,
  creditScore,
  creditCategory,
  eligibilityScore,
  lessonsCompleted,
  quizzesPassed,
  products,
  loans,
  installments,
  creditHistory,
}: {
  accountNumber: string;
  walletBalance: number;
  creditScore: number;
  creditCategory: string;
  eligibilityScore: number;
  lessonsCompleted: number;
  quizzesPassed: number;
  products: LoanProduct[];
  loans: Loan[];
  installments: LoanInstallment[];
  creditHistory: CreditHistoryRow[];
}) {
  const router = useRouter();
  const [selectedProduct, setSelectedProduct] = useState<LoanProduct | null>(
    products[0] ?? null
  );
  const [amount, setAmount] = useState<number>(
    products[0] ? Number(products[0].min_amount) : 10000
  );
  const [loading, setLoading] = useState(false);
  const [repayingId, setRepayingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function selectProduct(p: LoanProduct) {
    setSelectedProduct(p);
    setAmount(Number(p.min_amount));
    setError(null);
    setSuccess(null);
  }

  const previewInterest = selectedProduct
    ? Math.round(
        amount *
          (Number(selectedProduct.annual_interest_rate) / 100) *
          (selectedProduct.duration_days / 365) *
          100
      ) / 100
    : 0;
  const previewTotal = amount + previewInterest;
  const previewInstallment = selectedProduct
    ? previewTotal / selectedProduct.installment_count
    : 0;

  async function handleApplyLoan(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProduct) return;
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/bank/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loan_product_id: selectedProduct.id,
          requested_amount: Number(amount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Loan application rejected");
        return;
      }
      setSuccess(
        `Loan approved & disbursed! ${formatINR(amount)} credited to your Central Wallet.`
      );
      router.refresh();
    } catch {
      setError("Network error while submitting loan application.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRepay(loanId: string, installmentId: string) {
    setError(null);
    setSuccess(null);
    setRepayingId(installmentId);
    try {
      const res = await fetch("/api/bank/repay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loan_id: loanId, installment_id: installmentId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Repayment failed");
        return;
      }
      setSuccess("Instalment repaid! Your credit score has been updated.");
      router.refresh();
    } catch {
      setError("Network error during repayment.");
    } finally {
      setRepayingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="text-xs text-[#687386]">Bank Account</div>
          <div className="text-base font-bold font-mono text-[#172033] mt-1">
            {accountNumber}
          </div>
          <div className="text-[11px] text-[#687386] mt-1">
            Central Wallet: {formatINR(walletBalance)}
          </div>
        </Card>

        <Card className="p-5">
          <div className="text-xs text-[#687386]">Credit Score (0–1000)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#315FE8] mt-1">
            {creditScore > 0 ? creditScore : "Not Established"}
          </div>
          <div className="text-[11px] text-[#687386] mt-1">{creditCategory}</div>
        </Card>

        <Card className="p-5">
          <div className="text-xs text-[#687386]">Bank Eligibility Score</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#159B62] mt-1">
            {eligibilityScore} / 100
          </div>
          <div className="text-[11px] text-[#687386] mt-1">
            {lessonsCompleted} lessons • {quizzesPassed} bank quiz(zes)
          </div>
        </Card>

        <Card className="p-5">
          <div className="text-xs text-[#687386]">Active Virtual Loans</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#172033] mt-1">
            {loans.filter((l) => l.status === "active").length} / 2
          </div>
          <div className="text-[11px] text-[#687386] mt-1">Max 2 concurrent loans</div>
        </Card>
      </div>

      {error ? (
        <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#DC4848]/10 border border-[#DC4848]/30 text-sm text-[#DC4848]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      ) : null}

      {success ? (
        <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#159B62]/10 border border-[#159B62]/30 text-sm text-[#159B62]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Loan Tiers */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader
              title="Virtual Loan Products"
              subtitle="Complete Financial Academy lessons & Bank Readiness Quiz to unlock higher tiers"
            />
            <div className="p-4 grid sm:grid-cols-2 gap-3">
              {products.map((p) => {
                const eligible =
                  eligibilityScore >= p.min_eligibility_score &&
                  lessonsCompleted >= p.min_lessons_completed &&
                  creditScore >= p.min_credit_score;
                const isSelected = selectedProduct?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectProduct(p)}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      isSelected
                        ? "border-[#315FE8] bg-[#315FE8]/5"
                        : "border-[#E6EAF0] bg-white hover:bg-[#F7F9FC]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase text-[#315FE8]">
                        Tier {p.tier_level}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          eligible
                            ? "bg-[#159B62]/10 text-[#159B62]"
                            : "bg-[#F1F4F9] text-[#687386]"
                        }`}
                      >
                        {eligible ? "Eligible" : "Locked"}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-[#172033] mt-1.5">
                      {p.name}
                    </div>
                    <p className="text-xs text-[#687386] mt-1">{p.description}</p>
                    <div className="mt-3 pt-2.5 border-t border-[#E6EAF0] flex items-center justify-between text-xs font-mono">
                      <span>
                        {formatINR(p.min_amount)} – {formatINR(p.max_amount)}
                      </span>
                      <span className="text-[#687386]">
                        {p.annual_interest_rate}% p.a.
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Active Loans & Installments */}
          <Card>
            <CardHeader
              title="Repayment Schedule & Active Loans"
              subtitle="Pay instalments on time to improve your 0–1000 credit score"
            />
            {loans.length === 0 ? (
              <EmptyState
                title="No virtual loans yet"
                description="Apply for your Starter Micro Trading Loan once you complete 2 Academy lessons and pass the Bank Assessment."
              />
            ) : (
              <div className="p-4 space-y-4">
                {loans.map((loan) => {
                  const prod = Array.isArray(loan.loan_products)
                    ? loan.loan_products[0]
                    : loan.loan_products;
                  const loanInsts = installments.filter(
                    (i) => i.loan_id === loan.id
                  );
                  return (
                    <div
                      key={loan.id}
                      className="rounded-xl border border-[#E6EAF0] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-[#172033]">
                            {prod?.name ?? "Virtual Loan"}
                          </div>
                          <div className="text-xs text-[#687386]">
                            Principal {formatINR(loan.principal_amount)} •{" "}
                            {loan.interest_rate}% p.a. • Due{" "}
                            {formatDateIN(loan.due_date)}
                          </div>
                        </div>
                        <div className="text-right">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              loan.status === "closed"
                                ? "bg-[#159B62]/10 text-[#159B62]"
                                : "bg-[#315FE8]/10 text-[#315FE8]"
                            }`}
                          >
                            {loan.status}
                          </span>
                          <div className="text-xs font-mono font-bold text-[#DC4848] mt-1">
                            Outstanding: {formatINR(loan.outstanding_balance)}
                          </div>
                        </div>
                      </div>

                      <div className="divide-y divide-[#E6EAF0] border-t border-[#E6EAF0] pt-2">
                        {loanInsts.map((inst) => (
                          <div
                            key={inst.id}
                            className="py-2 flex items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#172033]">
                                Instalment #{inst.installment_number}
                              </span>
                              <span className="ml-2 text-[#687386]">
                                Due {formatDateIN(inst.due_date)}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono font-semibold">
                                {formatINR(inst.total_due)}
                              </span>
                              {inst.status === "paid" ? (
                                <span className="text-[#159B62] font-semibold">
                                  Paid
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={repayingId === inst.id}
                                  onClick={() => handleRepay(loan.id, inst.id)}
                                  className="px-3 py-1 rounded-lg bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-60 text-white font-semibold"
                                >
                                  {repayingId === inst.id ? "Paying..." : "Pay"}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Loan Application Panel & Credit History */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Loan Application"
              subtitle="Review all terms before accepting"
            />
            {selectedProduct ? (
              <form onSubmit={handleApplyLoan} className="p-5 space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-[#172033]">
                    <Landmark className="h-4 w-4 text-[#315FE8]" />
                    <span>{selectedProduct.name}</span>
                  </div>
                  <p className="text-xs text-[#687386] mt-1">
                    Requires: {selectedProduct.min_lessons_completed} lessons,{" "}
                    {selectedProduct.min_eligibility_score}+ eligibility,{" "}
                    {selectedProduct.min_credit_score}+ credit score.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#172033]" htmlFor="loanAmount">
                    Loan Amount (INR)
                  </label>
                  <input
                    id="loanAmount"
                    type="number"
                    min={Number(selectedProduct.min_amount)}
                    max={Number(selectedProduct.max_amount)}
                    step={500}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6EAF0] font-mono text-sm focus:outline-none focus:border-[#315FE8]"
                  />
                </div>

                <div className="rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#687386]">Principal</span>
                    <span className="font-mono font-semibold">{formatINR(amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#687386]">
                      Interest ({selectedProduct.annual_interest_rate}% p.a. /{" "}
                      {selectedProduct.duration_days}d)
                    </span>
                    <span className="font-mono font-semibold">{formatINR(previewInterest)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E6EAF0] pt-2">
                    <span className="font-semibold text-[#172033]">Total Repayable</span>
                    <span className="font-mono font-bold text-[#172033]">
                      {formatINR(previewTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#687386]">
                    <span>{selectedProduct.installment_count} Instalments of</span>
                    <span className="font-mono">{formatINR(previewInstallment)}</span>
                  </div>
                </div>

                <div className="text-[11px] text-[#687386] bg-[#F5F7FB] border border-[#E4E9F2] rounded-xl p-2.5">
                  This is a fictional in-game loan. It does not create a real-world debt.
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                >
                  {loading ? "Processing..." : "Accept Terms & Disburse Virtual Loan"}
                </button>
              </form>
            ) : null}
          </Card>

          <Card>
            <CardHeader
              title="Credit History"
              subtitle="Verified score events"
            />
            {creditHistory.length === 0 ? (
              <div className="p-5 text-xs text-[#687386] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#315FE8]" />
                <span>Credit history starts when you take and repay your first loan.</span>
              </div>
            ) : (
              <div className="p-4 space-y-2.5">
                {creditHistory.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-start justify-between gap-3 text-xs border-b border-[#E6EAF0] pb-2 last:border-0 last:pb-0"
                  >
                    <div>
                      <div className="font-medium text-[#172033]">{ch.reason}</div>
                      <div className="text-[11px] text-[#687386]">
                        {formatDateIN(ch.created_at)}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        ch.change_delta >= 0 ? "text-[#159B62]" : "text-[#DC4848]"
                      }`}
                    >
                      {ch.change_delta >= 0 ? "+" : ""}
                      {ch.change_delta} ({ch.new_score})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
