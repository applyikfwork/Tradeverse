import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/lib/services/player";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthenticatedPlayer();
  if (!auth) {
    redirect("/login");
  }

  if (!auth.snapshot.profile.onboarding_completed) {
    redirect("/onboarding");
  }

  return <AppShell player={auth.snapshot}>{children}</AppShell>;
}
