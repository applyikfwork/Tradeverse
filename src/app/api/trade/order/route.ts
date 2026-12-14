import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const OrderSchema = z.object({
  asset_id: z.string().uuid(),
  side: z.enum(["buy", "sell"]),
  order_type: z.enum(["market", "limit", "stop"]).default("market"),
  amount_inr: z.number().positive(),
  stop_loss: z.number().positive().nullable().optional(),
  take_profit: z.number().positive().nullable().optional(),
  trading_mode: z
    .enum(["live_sim", "historical_replay", "guided_practice", "advanced"])
    .default("live_sim"),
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
    const parsed = OrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: positionId, error } = await admin.rpc(
      "place_and_execute_trade",
      {
        p_user_id: user.id,
        p_asset_id: parsed.data.asset_id,
        p_side: parsed.data.side,
        p_order_type: parsed.data.order_type,
        p_amount_inr: parsed.data.amount_inr,
        p_stop_loss: parsed.data.stop_loss ?? null,
        p_take_profit: parsed.data.take_profit ?? null,
        p_trading_mode: parsed.data.trading_mode,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, position_id: positionId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Order execution failed" },
      { status: 500 }
    );
  }
}
