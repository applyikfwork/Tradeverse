import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { BankClient } from "@/components/bank/BankClient";
import { ContextDisclaimer } from "@/components/ui/StateViews";

export default async function BankPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [
    productsRes,
    loansRes,
    installmentsRes,
    creditHistRes,
    lessonsDoneRes,
    quizzesPassedRes,
  ] = await Promise.all([
    admin
      .from("loan_products")
      .select("*")
      .eq("is_active", true)
      .order("tier_level", { ascending: true }),
    admin
      .from("loans")
      .select("*, loan_products(name)")
      .eq("user_id", snapshot.userId)
      .order("disbursed_at", { ascending: false }),
    admin
      .from("loan_installments")
      .select("*")
      .eq("user_id", snapshot.userId)
      .order("installment_number", { ascending: true }),
    admin
      .from("credit_history")
      .select("*")
      .eq("user_id", snapshot.userId)
      .order("created_at", { ascending: false })
      .limit(15),
    admin
      .from("lesson_progress")
      .select("id", { count: "exact", head: true })
      .eq("user_id", snapshot.userId)
      .eq("completed", true),
    admin
      .from("quiz_attempts")
      .select("quiz_id")
      .eq("user_id", snapshot.userId)
      .eq("passed", true),
  ]);

  const lessonsCompleted = lessonsDoneRes.count ?? 0;
  const distinctQuizzes = new Set(
    (quizzesPassedRes.data ?? []).map((q) => q.quiz_id)
  ).size;
  const creditBonus =
    snapshot.bank.credit_score > 0
      ? Math.min(30, Math.floor(snapshot.bank.credit_score / 30))
      : 0;
  const eligibilityScore = Math.min(
    100,
    lessonsCompleted * 15 + distinctQuizzes * 25 + creditBonus
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">TRADEVERSE BANK</h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Virtual savings, eligibility-based INR loans, repayment schedules, and 0–1000 credit scoring.
        </p>
      </div>
      <ContextDisclaimer text="Virtual banking simulation. No actual deposits, loans or credit facilities are provided." />

      <BankClient
        accountNumber={snapshot.bank.account_number}
        walletBalance={snapshot.wallet.available_balance}
        creditScore={snapshot.bank.credit_score}
        creditCategory={snapshot.bank.credit_category}
        eligibilityScore={eligibilityScore}
        lessonsCompleted={lessonsCompleted}
        quizzesPassed={distinctQuizzes}
        products={productsRes.data ?? []}
        loans={loansRes.data ?? []}
        installments={installmentsRes.data ?? []}
        creditHistory={creditHistRes.data ?? []}
      />
    </div>
  );
}
