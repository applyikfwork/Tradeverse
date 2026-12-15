import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getServerDbClient } from "@/lib/supabase/admin";

const SavePayloadSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("preferences"),
    preferred_asset_id: z.string().uuid().optional(),
    preferred_timeframe: z.string().min(1).max(10),
    chart_type: z.enum([
      "candlestick",
      "hollow",
      "bar",
      "line",
      "area",
      "heikin_ashi",
    ]),
    show_volume: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal("indicators"),
    indicators: z.array(z.record(z.string(), z.unknown())),
  }),
  z.object({
    kind: z.literal("drawings"),
    asset_id: z.string().uuid(),
    drawings: z.array(
      z.object({
        id: z.string().optional(),
        drawing_type: z.string(),
        points: z.array(z.record(z.string(), z.unknown())),
        style: z.record(z.string(), z.unknown()).optional(),
        label: z.string().max(120).optional(),
      })
    ),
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
    const parsed = SavePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const db = await getServerDbClient();
    const d = parsed.data;

    if (d.kind === "preferences") {
      const { error } = await db.from("user_chart_preferences").upsert(
        {
          user_id: user.id,
          preferred_asset_id: d.preferred_asset_id ?? null,
          preferred_timeframe: d.preferred_timeframe,
          chart_type: d.chart_type,
          show_volume: d.show_volume,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (d.kind === "indicators") {
      const { error } = await db.from("user_indicator_layouts").upsert(
        {
          user_id: user.id,
          indicators: d.indicators,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (d.kind === "drawings") {
      // Replace user's private drawings for this asset cleanly
      await db
        .from("user_chart_drawings")
        .delete()
        .eq("user_id", user.id)
        .eq("asset_id", d.asset_id);

      if (d.drawings.length > 0) {
        const { error } = await db.from("user_chart_drawings").insert(
          d.drawings.map((item) => ({
            user_id: user.id,
            asset_id: d.asset_id,
            drawing_type: item.drawing_type,
            points: item.points,
            style: item.style ?? { color: "#2B59E6", lineWidth: 2 },
            label: item.label ?? "",
          }))
        );
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported kind" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save preferences" },
      { status: 500 }
    );
  }
}
