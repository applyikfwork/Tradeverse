"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, GraduationCap, HelpCircle } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";

interface Lesson {
  id: string;
  title: string;
  explanation: string;
  examples: string;
  xp_reward: number;
}

interface Course {
  id: string;
  title: string;
  category: string;
  description: string;
  difficulty: string;
  lessons: Lesson[];
}

interface QuizQuestion {
  id: string;
  question_text: string;
  options: string[];
  sort_order: number;
}

interface Quiz {
  id: string;
  title: string;
  passing_score: number;
  xp_reward: number;
  is_bank_assessment: boolean;
  quiz_questions: QuizQuestion[];
}

export function AcademyClient({
  courses,
  completedLessonIds,
  quizzes,
  passedQuizIds,
}: {
  courses: Course[];
  completedLessonIds: string[];
  quizzes: Quiz[];
  passedQuizIds: string[];
}) {
  const router = useRouter();
  const [busyLesson, setBusyLesson] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{
    quizId: string;
    score: number;
    passed: boolean;
    feedback: { question_id: string; is_correct: boolean; explanation: string }[];
  } | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  async function completeLesson(lessonId: string) {
    setBusyLesson(lessonId);
    try {
      const res = await fetch("/api/academy/complete-lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lesson_id: lessonId }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusyLesson(null);
    }
  }

  async function submitQuiz(quizId: string) {
    setSubmittingQuiz(true);
    try {
      const res = await fetch("/api/academy/submit-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quiz_id: quizId, answers }),
      });
      const data = await res.json();
      if (res.ok) {
        setQuizResult({
          quizId,
          score: data.score,
          passed: data.passed,
          feedback: data.feedback,
        });
        router.refresh();
      }
    } finally {
      setSubmittingQuiz(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {courses.map((course) => (
          <Card key={course.id}>
            <CardHeader
              title={course.title}
              subtitle={`${course.category} • ${course.difficulty}`}
              action={
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#315FE8]/10 text-[#315FE8] text-xs font-semibold">
                  <GraduationCap className="h-3.5 w-3.5" />
                  {course.lessons.filter((l) => completedLessonIds.includes(l.id)).length}/
                  {course.lessons.length} Done
                </span>
              }
            />
            <div className="p-5 space-y-4">
              <p className="text-xs text-[#687386]">{course.description}</p>
              <div className="space-y-3">
                {course.lessons.map((lesson) => {
                  const done = completedLessonIds.includes(lesson.id);
                  return (
                    <div
                      key={lesson.id}
                      className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E6EAF0] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-sm text-[#172033]">
                          <BookOpen className="h-4 w-4 text-[#315FE8]" />
                          <span>{lesson.title}</span>
                        </div>
                        <span className="text-xs font-semibold text-[#159B62]">
                          +{lesson.xp_reward} XP
                        </span>
                      </div>
                      <p className="text-xs text-[#172033] leading-relaxed">
                        {lesson.explanation}
                      </p>
                      {lesson.examples ? (
                        <div className="p-3 rounded-lg bg-white border border-[#E6EAF0] text-xs text-[#687386]">
                          <strong className="text-[#172033]">Practical Example: </strong>
                          {lesson.examples}
                        </div>
                      ) : null}
                      <div className="pt-1">
                        {done ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#159B62]">
                            <CheckCircle2 className="h-4 w-4" /> Completed
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyLesson === lesson.id}
                            onClick={() => completeLesson(lesson.id)}
                            className="px-4 py-1.5 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] text-white text-xs font-semibold"
                          >
                            {busyLesson === lesson.id
                              ? "Saving..."
                              : "Complete Lesson & Claim XP"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Quizzes & Bank Readiness Assessment */}
      {quizzes.map((quiz) => {
        const alreadyPassed = passedQuizIds.includes(quiz.id);
        return (
          <Card key={quiz.id}>
            <CardHeader
              title={quiz.title}
              subtitle={`Pass mark: ${quiz.passing_score}% • +${quiz.xp_reward} XP${
                quiz.is_bank_assessment ? " • Required for Tradeverse Bank Loan" : ""
              }`}
              action={
                alreadyPassed ? (
                  <span className="px-2.5 py-1 rounded-full bg-[#159B62]/10 text-[#159B62] text-xs font-semibold">
                    Passed
                  </span>
                ) : null
              }
            />
            <div className="p-5 space-y-5">
              {quiz.quiz_questions.map((q, idx) => {
                const fb =
                  quizResult?.quizId === quiz.id
                    ? quizResult.feedback.find((f) => f.question_id === q.id)
                    : null;
                return (
                  <div key={q.id} className="space-y-2">
                    <div className="flex items-start gap-2 text-sm font-semibold text-[#172033]">
                      <HelpCircle className="h-4 w-4 text-[#315FE8] shrink-0 mt-0.5" />
                      <span>
                        {idx + 1}. {q.question_text}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2 pl-6">
                      {q.options.map((opt, optIdx) => {
                        const selected = answers[q.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`text-left px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                              selected
                                ? "border-[#315FE8] bg-[#315FE8]/10 text-[#315FE8]"
                                : "border-[#E6EAF0] bg-white text-[#172033] hover:bg-[#F7F9FC]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {fb ? (
                      <div
                        className={`ml-6 p-2.5 rounded-lg text-xs ${
                          fb.is_correct
                            ? "bg-[#159B62]/10 text-[#159B62]"
                            : "bg-[#DC4848]/10 text-[#DC4848]"
                        }`}
                      >
                        {fb.is_correct ? "Correct! " : "Incorrect. "}
                        {fb.explanation}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {quizResult?.quizId === quiz.id ? (
                <div
                  className={`p-3.5 rounded-xl text-sm font-semibold ${
                    quizResult.passed
                      ? "bg-[#159B62]/10 text-[#159B62]"
                      : "bg-[#DC4848]/10 text-[#DC4848]"
                  }`}
                >
                  Score: {quizResult.score}% —{" "}
                  {quizResult.passed
                    ? "Passed! You can now apply for your Starter Loan in Tradeverse Bank."
                    : "Not quite there. Review the explanations above and try again."}
                </div>
              ) : null}

              <button
                type="button"
                disabled={submittingQuiz}
                onClick={() => submitQuiz(quiz.id)}
                className="px-5 py-2.5 rounded-xl bg-[#315FE8] hover:bg-[#254ED0] disabled:opacity-60 text-white text-sm font-semibold"
              >
                {submittingQuiz ? "Grading..." : "Submit Assessment"}
              </button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
