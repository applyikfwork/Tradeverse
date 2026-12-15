import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getServerDbClient } from "@/lib/supabase/admin";

const ConsentSchema = z.object({
  terms_version: z.string().min(1).default("1.0.0"),
  privacy_version: z.string().min(1).default("1.0.0"),
  marketing_opt_in: z.boolean().default(false),
  cookie_analytics_consent: z.boolean().default(false),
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
    const parsed = ConsentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid consent payload" }, { status: 400 });
    }

    const db = await getServerDbClient();
    const { error } = await db.from("user_legal_consents").insert({
      user_id: user.id,
      terms_version: parsed.data.terms_version,
      privacy_version: parsed.data.privacy_version,
      marketing_opt_in: parsed.data.marketing_opt_in,
      cookie_analytics_consent: parsed.data.cookie_analytics_consent,
      user_agent: request.headers.get("user-agent") ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record consent" },
      { status: 500 }
    );
  }
}
