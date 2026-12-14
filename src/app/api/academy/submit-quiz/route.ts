import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLevelFromXP } from "@/lib/constants";

const QuizSchema = z.object({
  quiz_id: z.string().uuid(),
  answers: z.record(z.string(), z.number().int().min(0)),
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
    const parsed = QuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quiz submission" }, { status: 400 });
    }

    const admin = createAdminClient();
    const [{ data: quiz }, { data: questions }] = await Promise.all([
      admin.from("quizzes").select("*").eq("id", parsed.data.quiz_id).single(),
      admin
        .from("quiz_questions")
        .select("*")
        .eq("quiz_id", parsed.data.quiz_id)
        .order("sort_order", { ascending: true }),
    ]);

    if (!quiz || !questions || questions.length === 0) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    let correct = 0;
    const feedback = questions.map((q) => {
      const chosen = parsed.data.answers[q.id];
      const isCorrect = chosen === q.correct_option_index;
      if (isCorrect) correct++;
      return {
        question_id: q.id,
        is_correct: isCorrect,
        correct_option_index: q.correct_option_index,
        explanation: q.explanation,
      };
    });

    const score = Math.round((correct / questions.length) * 100);
    const passed = score >= quiz.passing_score;

    const { data: priorPass } = await admin
      .from("quiz_attempts")
      .select("id")
      .eq("user_id", user.id)
      .eq("quiz_id", quiz.id)
      .eq("passed", true)
      .maybeSingle();

    await admin.from("quiz_attempts").insert({
      user_id: user.id,
      quiz_id: quiz.id,
      score,
      passed,
      answers: parsed.data.answers,
    });

    if (passed && !priorPass) {
      const { data: xpRow } = await admin
        .from("player_xp")
        .select("total_xp")
        .eq("user_id", user.id)
        .single();
      const newXp = Number(xpRow?.total_xp ?? 0) + Number(quiz.xp_reward ?? 75);
      const levelInfo = getLevelFromXP(newXp);
      await admin
        .from("player_xp")
        .update({ total_xp: newXp, current_level: levelInfo.level })
        .eq("user_id", user.id);

      // Update quizzes_passed mission progress
      const { data: quizMissions } = await admin
        .from("missions")
        .select("id, requirement_target")
        .eq("requirement_type", "quizzes_passed")
        .eq("is_active", true);

      for (const m of quizMissions ?? []) {
        await admin.from("mission_progress").upsert(
          {
            user_id: user.id,
            mission_id: m.id,
            current_progress: 1,
            completed: 1 >= m.requirement_target,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,mission_id" }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      score,
      passed,
      passing_score: quiz.passing_score,
      feedback,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to grade quiz" },
      { status: 500 }
    );
  }
}
