import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const CollectSchema = z.object({
  business_id: z.string().uuid(),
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
    const parsed = CollectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid business ID" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: biz } = await admin
      .from("businesses")
      .select("*")
      .eq("id", parsed.data.business_id)
      .eq("user_id", user.id)
      .single();

    if (!biz) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 });
    }

    // Prevent unlimited passive money: enforce 6-hour settlement cycle
    const lastCycle = new Date(biz.last_cycle_at).getTime();
    const elapsedHours = (Date.now() - lastCycle) / (1000 * 60 * 60);
    if (elapsedHours < 6) {
      const minsLeft = Math.ceil((6 - elapsedHours) * 60);
      return NextResponse.json(
        {
          error: `Next operating cycle available in ${minsLeft} minute(s). Businesses settle every 6 hours.`,
        },
        { status: 400 }
      );
    }

    const grossRevenue = Number(biz.base_revenue) * (1 + (biz.upgrade_level - 1) * 0.25);
    const operatingCost = Number(biz.operating_cost);
    const netProfit = Math.round((grossRevenue - operatingCost) * 100) / 100;

    if (netProfit > 0) {
      const { data: txId, error: txErr } = await admin.rpc(
        "apply_wallet_transaction",
        {
          p_user_id: user.id,
          p_tx_type: "business_income",
          p_amount: netProfit,
          p_direction: "credit",
          p_description: `Operating Cycle Net Income: ${biz.name}`,
          p_related_type: "business",
          p_related_id: biz.id,
          p_counter_account: "empire_equity",
        }
      );
      if (txErr) {
        return NextResponse.json({ error: txErr.message }, { status: 400 });
      }
      await admin.from("business_transactions").insert({
        business_id: biz.id,
        user_id: user.id,
        tx_kind: "revenue",
        amount: netProfit,
        ledger_transaction_id: txId,
      });
    }

    await admin
      .from("businesses")
      .update({ last_cycle_at: new Date().toISOString() })
      .eq("id", biz.id);

    return NextResponse.json({ ok: true, net_profit: netProfit });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Operating cycle failed" },
      { status: 500 }
    );
  }
}
