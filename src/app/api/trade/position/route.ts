import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getServerDbClient } from "@/lib/supabase/admin";

const UpdatePositionSchema = z.object({
  position_id: z.string().uuid(),
  stop_loss: z.number().positive().nullable().optional(),
  take_profit: z.number().positive().nullable().optional(),
});

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = UpdatePositionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid SL/TP update" }, { status: 400 });
    }

    const db = await getServerDbClient();
    const { error } = await db.rpc("update_position_sl_tp", {
      p_user_id: user.id,
      p_position_id: parsed.data.position_id,
      p_stop_loss: parsed.data.stop_loss ?? null,
      p_take_profit: parsed.data.take_profit ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
