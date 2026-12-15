import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getServerDbClient } from "@/lib/supabase/admin";
import { getVerifiedMarketData } from "@/lib/market-data/adapter";

const CloseSchema = z.object({
  position_id: z.string().uuid(),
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
    const parsed = CloseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid close request" }, { status: 400 });
    }

    const db = await getServerDbClient();
    const { data: pos } = await db
      .from("trading_positions")
      .select("id, asset_id, status")
      .eq("id", parsed.data.position_id)
      .eq("user_id", user.id)
      .eq("status", "open")
      .maybeSingle();

    if (!pos) {
      return NextResponse.json(
        { error: "Open position not found" },
        { status: 404 }
      );
    }

    // Always verify live exit price on server (never trust client price)
    const market = await getVerifiedMarketData(pos.asset_id, "1m");
    if (market.feedStatus === "unavailable" || market.currentPrice == null) {
      return NextResponse.json(
        {
          error:
            "LIVE DATA UNAVAILABLE — Cannot verify exit price right now. Existing positions remain preserved.",
        },
        { status: 400 }
      );
    }

    const { data: pnl, error } = await db.rpc("close_trading_position", {
      p_user_id: user.id,
      p_position_id: parsed.data.position_id,
      p_close_price: market.currentPrice,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      realized_pnl: pnl,
      exit_price: market.currentPrice,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Close position failed" },
      { status: 500 }
    );
  }
}
