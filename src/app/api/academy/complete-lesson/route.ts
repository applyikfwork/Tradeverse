import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLevelFromXP } from "@/lib/constants";

const LessonSchema = z.object({
  lesson_id: z.string().uuid(),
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
    const parsed = LessonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid lesson ID" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: lesson } = await admin
      .from("lessons")
      .select("id, title, xp_reward")
      .eq("id", parsed.data.lesson_id)
      .eq("is_published", true)
      .single();

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const { data: existing } = await admin
      .from("lesson_progress")
      .select("id")
      .eq("user_id", user.id)
      .eq("lesson_id", lesson.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ ok: true, already_completed: true });
    }

    await admin.from("lesson_progress").insert({
      user_id: user.id,
      lesson_id: lesson.id,
      completed: true,
    });

    // Award XP
    const { data: xpRow } = await admin
      .from("player_xp")
      .select("total_xp")
      .eq("user_id", user.id)
      .single();

    const newXp = Number(xpRow?.total_xp ?? 0) + Number(lesson.xp_reward ?? 50);
    const levelInfo = getLevelFromXP(newXp);

    await admin
      .from("player_xp")
      .update({
        total_xp: newXp,
        current_level: levelInfo.level,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    // Check total lessons completed for First Lesson achievement & missions
    const { count: lessonsCount } = await admin
      .from("lesson_progress")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("completed", true);

    if ((lessonsCount ?? 0) === 1) {
      await admin.from("financial_journey_events").insert({
        user_id: user.id,
        event_type: "first_lesson",
        title: "First Academy Lesson Completed",
        description: `Completed "${lesson.title}" in the Financial Academy.`,
      });
    }

    // Sync lessons_completed mission progress
    const { data: lessonMissions } = await admin
      .from("missions")
      .select("id, requirement_target")
      .eq("requirement_type", "lessons_completed")
      .eq("is_active", true);

    for (const m of lessonMissions ?? []) {
      const doneCount = lessonsCount ?? 1;
      await admin.from("mission_progress").upsert(
        {
          user_id: user.id,
          mission_id: m.id,
          current_progress: Math.min(doneCount, m.requirement_target),
          completed: doneCount >= m.requirement_target,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,mission_id" }
      );
    }

    return NextResponse.json({ ok: true, xp_awarded: lesson.xp_reward });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to complete lesson" },
      { status: 500 }
    );
  }
}
