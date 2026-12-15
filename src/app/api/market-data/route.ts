import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getVerifiedMarketData } from "@/lib/market-data/adapter";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const assetId = searchParams.get("assetId");
    const timeframe = searchParams.get("timeframe") || "15m";

    if (!assetId) {
      return NextResponse.json(
        { error: "assetId is required" },
        { status: 400 }
      );
    }

    const data = await getVerifiedMarketData(assetId, timeframe);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load market data",
      },
      { status: 500 }
    );
  }
}
