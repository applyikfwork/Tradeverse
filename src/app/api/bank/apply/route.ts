import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensurePlayerInitialized } from "@/lib/services/player";

const ApplyLoanSchema = z.object({
  loan_product_id: z.string().uuid(),
  requested_amount: z.number().positive(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensurePlayerInitialized(user.id, user.email);

    const body = await request.json();
    const parsed = ApplyLoanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid loan request" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: loanId, error } = await admin.rpc("apply_and_disburse_loan", {
      p_user_id: user.id,
      p_loan_product_id: parsed.data.loan_product_id,
      p_requested_amount: parsed.data.requested_amount,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, loan_id: loanId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Loan application failed" },
      { status: 500 }
    );
  }
}
