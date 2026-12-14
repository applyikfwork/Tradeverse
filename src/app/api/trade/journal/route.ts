import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const JournalSchema = z.object({
  position_id: z.string().uuid(),
  entry_reasoning: z.string().max(1000).default(""),
  exit_reasoning: z.string().max(1000).default(""),
  strategy: z.string().max(120).default(""),
  emotional_state: z.string().max(60).default("calm"),
  mistakes: z.string().max(500).default(""),
  lessons_learned: z.string().max(1000).default(""),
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
    const parsed = JournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid journal entry" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("trading_journals")
      .update({
        entry_reasoning: parsed.data.entry_reasoning,
        exit_reasoning: parsed.data.exit_reasoning,
        strategy: parsed.data.strategy,
        emotional_state: parsed.data.emotional_state,
        mistakes: parsed.data.mistakes,
        lessons_learned: parsed.data.lessons_learned,
        updated_at: new Date().toISOString(),
      })
      .eq("position_id", parsed.data.position_id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save journal" },
      { status: 500 }
    );
  }
}
