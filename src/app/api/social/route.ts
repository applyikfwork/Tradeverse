import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const SocialActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_post"),
    category: z.enum([
      "general",
      "market_discussion",
      "trading_journal",
      "achievement",
      "question",
    ]),
    content: z.string().trim().min(2).max(2000),
  }),
  z.object({
    action: z.literal("comment"),
    post_id: z.string().uuid(),
    content: z.string().trim().min(1).max(1000),
  }),
  z.object({
    action: z.literal("react"),
    post_id: z.string().uuid(),
    reaction_type: z
      .enum(["like", "insightful", "bullish", "celebrate"])
      .default("like"),
  }),
  z.object({
    action: z.literal("follow"),
    target_user_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("join_club"),
    club_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("publish_analysis"),
    asset_symbol: z.string().min(2).max(20),
    direction: z.enum(["bullish", "bearish"]),
    timeframe: z.string().min(1).max(10),
    entry_zone: z.string().min(1).max(60),
    stop_loss: z.string().min(1).max(60),
    target: z.string().min(1).max(60),
    explanation: z.string().min(10).max(1500),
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

    const body = await request.json();
    const parsed = SocialActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid social action" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const payload = parsed.data;

    if (payload.action === "create_post") {
      const { data: post, error } = await admin
        .from("posts")
        .insert({
          user_id: user.id,
          category: payload.category,
          content: payload.content,
        })
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      // Update posts_created mission progress
      const { count: postsCount } = await admin
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);

      const { data: postMissions } = await admin
        .from("missions")
        .select("id, requirement_target")
        .eq("requirement_type", "posts_created")
        .eq("is_active", true);

      for (const m of postMissions ?? []) {
        const cnt = postsCount ?? 1;
        await admin.from("mission_progress").upsert(
          {
            user_id: user.id,
            mission_id: m.id,
            current_progress: Math.min(cnt, m.requirement_target),
            completed: cnt >= m.requirement_target,
          },
          { onConflict: "user_id,mission_id" }
        );
      }

      return NextResponse.json({ ok: true, post_id: post.id });
    }

    if (payload.action === "comment") {
      const { error } = await admin.from("post_comments").insert({
        post_id: payload.post_id,
        user_id: user.id,
        content: payload.content,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      const { data: postRow } = await admin
        .from("posts")
        .select("user_id, comments_count")
        .eq("id", payload.post_id)
        .single();

      if (postRow) {
        await admin
          .from("posts")
          .update({ comments_count: Number(postRow.comments_count ?? 0) + 1 })
          .eq("id", payload.post_id);

        if (postRow.user_id !== user.id) {
          await admin.from("notifications").insert({
            user_id: postRow.user_id,
            notification_type: "new_comment",
            title: "New Comment on Your Post",
            body: payload.content.slice(0, 120),
            link_url: "/social",
          });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (payload.action === "react") {
      const { data: existing } = await admin
        .from("post_reactions")
        .select("id")
        .eq("post_id", payload.post_id)
        .eq("user_id", user.id)
        .eq("reaction_type", payload.reaction_type)
        .maybeSingle();

      if (existing) {
        await admin.from("post_reactions").delete().eq("id", existing.id);
      } else {
        await admin.from("post_reactions").insert({
          post_id: payload.post_id,
          user_id: user.id,
          reaction_type: payload.reaction_type,
        });
      }

      const { count } = await admin
        .from("post_reactions")
        .select("id", { count: "exact", head: true })
        .eq("post_id", payload.post_id);

      await admin
        .from("posts")
        .update({ likes_count: count ?? 0 })
        .eq("id", payload.post_id);

      return NextResponse.json({ ok: true, likes_count: count ?? 0 });
    }

    if (payload.action === "follow") {
      if (payload.target_user_id === user.id) {
        return NextResponse.json({ error: "Cannot follow yourself" }, { status: 400 });
      }
      const { data: existing } = await admin
        .from("follows")
        .select("follower_id")
        .eq("follower_id", user.id)
        .eq("following_id", payload.target_user_id)
        .maybeSingle();

      if (existing) {
        await admin
          .from("follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("following_id", payload.target_user_id);
      } else {
        await admin.from("follows").insert({
          follower_id: user.id,
          following_id: payload.target_user_id,
        });
        await admin.from("notifications").upsert(
          {
            user_id: payload.target_user_id,
            notification_type: "new_follower",
            title: "New Follower",
            body: "A player started following your public profile.",
            link_url: "/social",
            dedup_key: `follow_${user.id}_${payload.target_user_id}`,
          },
          { onConflict: "user_id,dedup_key" }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (payload.action === "join_club") {
      await admin.from("club_members").upsert(
        {
          club_id: payload.club_id,
          user_id: user.id,
          role: "member",
        },
        { onConflict: "club_id,user_id" }
      );
      return NextResponse.json({ ok: true });
    }

    if (payload.action === "publish_analysis") {
      const { error } = await admin.from("shared_analysis").insert({
        user_id: user.id,
        asset_symbol: payload.asset_symbol,
        direction: payload.direction,
        timeframe: payload.timeframe,
        entry_zone: payload.entry_zone,
        stop_loss: payload.stop_loss,
        target: payload.target,
        explanation: payload.explanation,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Social action failed" },
      { status: 500 }
    );
  }
}
