import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let auth: Awaited<ReturnType<typeof getAuthenticatedPlayer>> = null;
  let loadError: string | null = null;

  try {
    auth = await getAuthenticatedPlayer();
  } catch (err) {
    loadError =
      err instanceof Error
        ? err.message
        : "Unable to initialize player session.";
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white border border-[#E6EAF0] rounded-2xl p-6 space-y-3">
          <h1 className="text-lg font-bold text-[#DC4848]">
            Database Setup Required
          </h1>
          <p className="text-sm text-[#172033]">{loadError}</p>
          <p className="text-xs text-[#687386]">
            Make sure you have executed{" "}
            <code className="px-1.5 py-0.5 rounded bg-[#F1F4F9]">
              supabase/TRADEVERSE_FULL_SETUP.sql
            </code>{" "}
            in your Supabase SQL Editor and configured{" "}
            <code className="px-1.5 py-0.5 rounded bg-[#F1F4F9]">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="px-1.5 py-0.5 rounded bg-[#F1F4F9]">
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
            </code>
            .
          </p>
        </div>
      </div>
    );
  }

  if (!auth) {
    redirect("/login");
  }

  if (!auth.snapshot.profile.onboarding_completed) {
    redirect("/onboarding");
  }

  return <AppShell player={auth.snapshot}>{children}</AppShell>;
}
