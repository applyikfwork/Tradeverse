import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const RepaySchema = z.object({
  loan_id: z.string().uuid(),
  installment_id: z.string().uuid(),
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

    const body = await request.json();
    const parsed = RepaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid repayment payload" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: txId, error } = await admin.rpc("repay_loan_installment", {
      p_user_id: user.id,
      p_loan_id: parsed.data.loan_id,
      p_installment_id: parsed.data.installment_id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, transaction_id: txId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Repayment failed" },
      { status: 500 }
    );
  }
}
