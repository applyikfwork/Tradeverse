import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getServerDbClient } from "@/lib/supabase/admin";
import { ensurePlayerInitialized } from "@/lib/services/player";

const OnboardingSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "Username must be 3–20 lowercase letters, numbers, or underscores"),
  display_name: z.string().trim().min(2).max(50),
  bio: z.string().trim().max(280).optional().default(""),
  experience_level: z.enum(["beginner", "intermediate", "advanced"]),
  market_interests: z.array(z.string()).max(6).default([]),
  avatar_url: z.string().url().optional().nullable(),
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
    const parsed = OnboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid onboarding data" },
        { status: 400 }
      );
    }

    const admin = await getServerDbClient();
    const { data: existing } = await admin
      .from("profiles")
      .select("id")
      .eq("username", parsed.data.username)
      .neq("id", user.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "That username is already taken. Please choose another." },
        { status: 409 }
      );
    }

    const { error: updateErr } = await admin
      .from("profiles")
      .update({
        username: parsed.data.username,
        display_name: parsed.data.display_name,
        bio: parsed.data.bio,
        experience_level: parsed.data.experience_level,
        market_interests: parsed.data.market_interests,
        avatar_url: parsed.data.avatar_url ?? null,
        country: "India",
        currency: "INR",
        onboarding_completed: true,
      })
      .eq("id", user.id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Onboarding failed" },
      { status: 500 }
    );
  }
}
