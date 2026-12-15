import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { createAdminClient } from "@/lib/supabase/admin";
import { AcademyClient } from "@/components/academy/AcademyClient";
import { ContextDisclaimer } from "@/components/ui/StateViews";

export default async function AcademyPage() {
  const auth = await getAuthenticatedPlayer();
  if (!auth) redirect("/login");
  const { snapshot } = auth;

  const admin = createAdminClient();
  const [coursesRes, lessonsRes, progressRes, quizzesRes, attemptsRes] =
    await Promise.all([
      admin
        .from("courses")
        .select("*")
        .eq("is_published", true)
        .order("sort_order", { ascending: true }),
      admin
        .from("lessons")
        .select("*")
        .eq("is_published", true)
        .order("sort_order", { ascending: true }),
      admin
        .from("lesson_progress")
        .select("lesson_id")
        .eq("user_id", snapshot.userId)
        .eq("completed", true),
      admin
        .from("quizzes")
        .select("*, quiz_questions(*)")
        .eq("is_published", true),
      admin
        .from("quiz_attempts")
        .select("quiz_id")
        .eq("user_id", snapshot.userId)
        .eq("passed", true),
    ]);

  const courses = (coursesRes.data ?? []).map((c) => ({
    ...c,
    lessons: (lessonsRes.data ?? []).filter((l) => l.course_id === c.id),
  }));

  const completedLessonIds = (progressRes.data ?? []).map((p) => p.lesson_id);
  const passedQuizIds = Array.from(
    new Set((attemptsRes.data ?? []).map((a) => a.quiz_id))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#172033]">Financial Academy</h1>
        <p className="text-sm text-[#687386] mt-0.5">
          Master market fundamentals, chart structure, and risk sizing to unlock Tradeverse Bank loans.
        </p>
      </div>
      <ContextDisclaimer text="Content is provided for general informational and entertainment purposes. It is not personalized financial advice or a guarantee of learning outcomes." />

      <AcademyClient
        courses={courses}
        completedLessonIds={completedLessonIds}
        quizzes={quizzesRes.data ?? []}
        passedQuizIds={passedQuizIds}
      />
    </div>
  );
}
