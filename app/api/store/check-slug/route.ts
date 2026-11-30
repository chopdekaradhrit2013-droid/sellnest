import { NextRequest, NextResponse } from "next/server";
import { validateSlug } from "@/lib/slugUtils";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import { MAKER_STORIES } from "@/data/sampleData";
import { escapeSqlLike } from "@/lib/utils";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawSlug = searchParams.get("slug") || "";
  const currentStoreId = searchParams.get("storeId");

  const validation = validateSlug(rawSlug);
  if (!validation.isValid) {
    return NextResponse.json({
      available: false,
      cleanSlug: validation.cleanSlug,
      error: validation.error,
    });
  }

  const cleanSlug = validation.cleanSlug;

  // Check demo/showcase handles unless editing that demo store
  const isShowcaseTaken =
    MAKER_STORIES.some((m) => m.handle.toLowerCase() === cleanSlug) &&
    currentStoreId !== "demo-store-1";
  if (isShowcaseTaken) {
    return NextResponse.json({
      available: false,
      cleanSlug,
      error: `The handle "${cleanSlug}" is already taken by another store.`,
    });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      available: true,
      cleanSlug,
      message: "Handle is available (demo mode)",
    });
  }

  try {
    const supabase = await createServiceRoleSupabaseClient();
    let query = supabase
      .from("stores")
      .select("id, slug")
      .ilike("slug", escapeSqlLike(cleanSlug));

    if (currentStoreId && UUID_REGEX.test(currentStoreId)) {
      query = query.neq("id", currentStoreId);
    }

    const { data, error } = await query.limit(1);

    if (error) {
      console.error("Error checking slug availability:", error);
      return NextResponse.json(
        {
          available: false,
          cleanSlug,
          error: "Unable to verify handle availability right now.",
        },
        { status: 500 }
      );
    }

    if (data && data.length > 0) {
      return NextResponse.json({
        available: false,
        cleanSlug,
        error: `The handle "${cleanSlug}" is already taken by another store.`,
      });
    }

    return NextResponse.json({
      available: true,
      cleanSlug,
      message: "Handle is available!",
    });
  } catch (err: any) {
    console.error("Check slug exception:", err);
    return NextResponse.json(
      {
        available: false,
        cleanSlug,
        error: "Unable to verify handle availability right now.",
      },
      { status: 500 }
    );
  }
}
