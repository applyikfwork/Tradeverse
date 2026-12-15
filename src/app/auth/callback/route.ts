import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServerDbClient } from "@/lib/supabase/admin";
import { ensurePlayerInitialized } from "@/lib/services/player";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      await ensurePlayerInitialized(data.user.id, data.user.email);

      const meta = data.user.user_metadata ?? {};
      if (meta.terms_version && meta.privacy_version) {
        const db = await getServerDbClient();
        const { count } = await db
          .from("user_legal_consents")
          .select("id", { count: "exact", head: true })
          .eq("user_id", data.user.id);

        if ((count ?? 0) === 0) {
          await db.from("user_legal_consents").insert({
            user_id: data.user.id,
            terms_version: String(meta.terms_version),
            privacy_version: String(meta.privacy_version),
            marketing_opt_in: Boolean(meta.marketing_opt_in),
          });
        }
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
