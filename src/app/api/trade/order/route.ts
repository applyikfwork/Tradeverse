import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getServerDbClient } from "@/lib/supabase/admin";
import { getVerifiedMarketData } from "@/lib/market-data/adapter";

const OrderSchema = z.object({
  asset_id: z.string().uuid(),
  side: z.enum(["buy", "sell"]),
  order_type: z.enum(["market", "limit", "stop"]).default("market"),
  amount_inr: z.number().positive(),
  requested_price: z.number().positive().nullable().optional(),
  stop_loss: z.number().positive().nullable().optional(),
  take_profit: z.number().positive().nullable().optional(),
  trading_mode: z
    .enum(["live_sim", "historical_replay", "guided_practice", "advanced"])
    .default("live_sim"),
  idempotency_key: z.string().max(120).optional(),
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

    const d = parsed.data;
    const market = await getVerifiedMarketData(d.asset_id, "1m");

    if (
      d.order_type === "market" &&
      (market.feedStatus === "unavailable" || market.currentPrice == null)
    ) {
      return NextResponse.json(
        {
          error:
            "LIVE DATA UNAVAILABLE — Market orders are disabled until a verified price feed is restored.",
        },
        { status: 400 }
      );
    }

    const refPrice =
      d.order_type === "market"
        ? market.currentPrice!
        : d.requested_price ?? market.currentPrice;

    if (!refPrice || refPrice <= 0) {
      return NextResponse.json(
        { error: "A valid trigger price is required." },
        { status: 400 }
      );
    }

    // Validate SL/TP orientation relative to side and reference price
    if (d.side === "buy") {
      if (d.stop_loss != null && d.stop_loss >= refPrice) {
        return NextResponse.json(
          { error: "For a BUY order, Stop Loss must be below entry price." },
          { status: 400 }
        );
      }
      if (d.take_profit != null && d.take_profit <= refPrice) {
        return NextResponse.json(
          { error: "For a BUY order, Take Profit must be above entry price." },
          { status: 400 }
        );
      }
    } else {
      if (d.stop_loss != null && d.stop_loss <= refPrice) {
        return NextResponse.json(
          { error: "For a SELL order, Stop Loss must be above entry price." },
          { status: 400 }
        );
      }
      if (d.take_profit != null && d.take_profit >= refPrice) {
        return NextResponse.json(
          { error: "For a SELL order, Take Profit must be below entry price." },
          { status: 400 }
        );
      }
    }

    const db = await getServerDbClient();
    const { data: result, error } = await db.rpc("place_virtual_order_v2", {
      p_user_id: user.id,
      p_asset_id: d.asset_id,
      p_side: d.side,
      p_order_type: d.order_type,
      p_amount_inr: d.amount_inr,
      p_verified_price: market.currentPrice ?? refPrice,
      p_requested_price: d.requested_price ?? null,
      p_stop_loss: d.stop_loss ?? null,
      p_take_profit: d.take_profit ?? null,
      p_trading_mode: d.trading_mode,
      p_idempotency_key: d.idempotency_key ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, ...(result as Record<string, unknown>) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Order execution failed" },
      { status: 500 }
    );
  }
}
