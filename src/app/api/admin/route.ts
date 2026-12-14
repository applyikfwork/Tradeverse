import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_user_status"),
    target_user_id: z.string().uuid(),
    account_status: z.enum(["active", "restricted", "suspended", "banned"]),
    reason: z.string().trim().min(5),
  }),
  z.object({
    action: z.literal("adjust_ledger"),
    target_user_id: z.string().uuid(),
    amount: z.number().positive(),
    direction: z.enum(["credit", "debit"]),
    reason: z.string().trim().min(5),
  }),
  z.object({
    action: z.literal("create_mission"),
    code: z.string().trim().min(3).max(40),
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().min(5).max(300),
    mission_type: z.enum([
      "daily",
      "weekly",
      "beginner",
      "trading",
      "banking",
      "empire",
      "social",
      "seasonal",
    ]),
    requirement_type: z.string().trim().min(2),
    requirement_target: z.number().int().positive(),
    xp_reward: z.number().int().min(0),
    inr_reward: z.number().min(0),
  }),
  z.object({
    action: z.literal("create_news"),
    news_type: z.enum([
      "empire_news",
      "market_news",
      "platform_announcement",
      "player_spotlight",
      "global_event",
    ]),
    title: z.string().trim().min(4).max(160),
    summary: z.string().trim().min(4).max(300),
    body: z.string().trim().min(10).max(3000),
  }),
  z.object({
    action: z.literal("create_asset"),
    symbol: z.string().trim().toUpperCase().min(2).max(16),
    name: z.string().trim().min(3).max(80),
    asset_class: z.enum(["commodity", "forex", "index", "equity", "crypto_sim"]),
    current_price: z.number().positive(),
  }),
]);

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
    if (roleList.length === 0) {
      return NextResponse.json(
        { error: "Forbidden: Admin role required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = AdminActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid admin action" },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    if (payload.action === "set_user_status") {
      if (
        !roleList.some((r) =>
          ["super_admin", "support_admin", "community_moderator"].includes(r)
        )
      ) {
        return NextResponse.json({ error: "Insufficient role" }, { status: 403 });
      }

      const { data: prev } = await admin
        .from("profiles")
        .select("account_status")
        .eq("id", payload.target_user_id)
        .single();

      await admin
        .from("profiles")
        .update({ account_status: payload.account_status })
        .eq("id", payload.target_user_id);

      await admin.from("admin_audit_logs").insert({
        admin_id: user.id,
        action: "set_user_status",
        target_type: "profile",
        target_id: payload.target_user_id,
        reason: payload.reason,
        before_state: { account_status: prev?.account_status },
        after_state: { account_status: payload.account_status },
      });

      return NextResponse.json({ ok: true });
    }

    if (payload.action === "adjust_ledger") {
      if (
        !roleList.some((r) => ["super_admin", "finance_admin"].includes(r))
      ) {
        return NextResponse.json({ error: "Insufficient role" }, { status: 403 });
      }
      const { data: txId, error } = await admin.rpc("admin_adjust_ledger", {
        p_admin_id: user.id,
        p_target_user_id: payload.target_user_id,
        p_amount: payload.amount,
        p_direction: payload.direction,
        p_reason: payload.reason,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, transaction_id: txId });
    }

    if (payload.action === "create_mission") {
      if (!roleList.some((r) => ["super_admin", "content_admin"].includes(r))) {
        return NextResponse.json({ error: "Insufficient role" }, { status: 403 });
      }
      const { data: mission, error } = await admin
        .from("missions")
        .insert({
          code: payload.code,
          title: payload.title,
          description: payload.description,
          mission_type: payload.mission_type,
          requirement_type: payload.requirement_type,
          requirement_target: payload.requirement_target,
          xp_reward: payload.xp_reward,
          inr_reward: payload.inr_reward,
        })
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await admin.from("admin_audit_logs").insert({
        admin_id: user.id,
        action: "create_mission",
        target_type: "mission",
        target_id: mission.id,
        reason: `Created mission ${payload.code}`,
        after_state: payload,
      });

      return NextResponse.json({ ok: true, id: mission.id });
    }

    if (payload.action === "create_news") {
      if (!roleList.some((r) => ["super_admin", "content_admin"].includes(r))) {
        return NextResponse.json({ error: "Insufficient role" }, { status: 403 });
      }
      const { data: news, error } = await admin
        .from("news_items")
        .insert({
          news_type: payload.news_type,
          title: payload.title,
          summary: payload.summary,
          body: payload.body,
          is_fictional: true,
          source_label: "Tradeverse Admin Desk",
        })
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await admin.from("admin_audit_logs").insert({
        admin_id: user.id,
        action: "create_news",
        target_type: "news_item",
        target_id: news.id,
        reason: `Published announcement: ${payload.title}`,
      });

      return NextResponse.json({ ok: true, id: news.id });
    }

    if (payload.action === "create_asset") {
      if (!roleList.some((r) => ["super_admin", "finance_admin"].includes(r))) {
        return NextResponse.json({ error: "Insufficient role" }, { status: 403 });
      }
      const { data: asset, error } = await admin
        .from("trading_assets")
        .insert({
          symbol: payload.symbol,
          name: payload.name,
          asset_class: payload.asset_class,
          quote_currency: "INR",
          current_price: payload.current_price,
          daily_open_price: payload.current_price,
        })
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await admin.from("admin_audit_logs").insert({
        admin_id: user.id,
        action: "create_trading_asset",
        target_type: "trading_asset",
        target_id: asset.id,
        reason: `Added trading asset ${payload.symbol}`,
        after_state: payload,
      });

      return NextResponse.json({ ok: true, id: asset.id });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin request failed" },
      { status: 500 }
    );
  }
}
