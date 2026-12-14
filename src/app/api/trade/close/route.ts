import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const CloseSchema = z.object({
  position_id: z.string().uuid(),
  close_price: z.number().positive().optional(),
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

    const admin = createAdminClient();
    const { data: pnl, error } = await admin.rpc("close_trading_position", {
      p_user_id: user.id,
      p_position_id: parsed.data.position_id,
      p_close_price: parsed.data.close_price ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, realized_pnl: pnl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Close position failed" },
      { status: 500 }
    );
  }
}
