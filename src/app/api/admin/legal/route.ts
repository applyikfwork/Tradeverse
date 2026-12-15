import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const PublishLegalSchema = z.object({
  slug: z.string().min(2).max(80),
  title: z.string().min(3).max(160),
  version: z.string().min(1).max(32),
  summary: z.string().min(5).max(1000),
  effective_date: z.string().min(8),
  requires_reconsent: z.boolean().default(false),
  sections: z
    .array(
      z.object({
        id: z.string().min(1),
        heading: z.string().min(1),
        body: z.string().min(1),
      })
    )
    .min(1),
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

    const admin = createAdminClient();
    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const roleList = (roles ?? []).map((r) => String(r.role));
    if (
      !roleList.some((r) => ["super_admin", "content_admin"].includes(r))
    ) {
      return NextResponse.json(
        { error: "Forbidden: Requires super_admin or content_admin role" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = PublishLegalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid legal document" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Mark prior versions non-current without deleting version history
    await admin
      .from("legal_documents")
      .update({ is_current: false })
      .eq("slug", d.slug)
      .eq("is_current", true);

    const { data: created, error } = await admin
      .from("legal_documents")
      .insert({
        slug: d.slug,
        title: d.title,
        version: d.version,
        summary: d.summary,
        sections: d.sections,
        effective_date: d.effective_date,
        is_current: true,
        requires_reconsent: d.requires_reconsent,
        updated_by: user.id,
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await admin.from("admin_audit_logs").insert({
      admin_id: user.id,
      action: "publish_legal_document",
      target_type: "legal_document",
      target_id: created.id,
      reason: `Published ${d.slug} v${d.version} (effective ${d.effective_date})`,
      after_state: {
        slug: d.slug,
        version: d.version,
        requires_reconsent: d.requires_reconsent,
      },
    });

    return NextResponse.json({ ok: true, id: created.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to publish policy" },
      { status: 500 }
    );
  }
}
