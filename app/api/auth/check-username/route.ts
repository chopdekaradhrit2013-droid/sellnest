import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { RESERVED_SLUGS } from "@/lib/slugUtils";
import { escapeSqlLike } from "@/lib/utils";

export async function POST(request: NextRequest) {
  try {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { available: false, error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const username = body?.username;

    if (!username || typeof username !== "string") {
      return NextResponse.json(
        { available: false, error: "Username is required." },
        { status: 400 }
      );
    }

    const cleanUsername = username.trim().toLowerCase();

    // Regex validation: 3-30 chars, alphanumeric + underscore or hyphen
    const usernameRegex = /^[a-z0-9_-]{3,30}$/;
    if (!usernameRegex.test(cleanUsername)) {
      return NextResponse.json(
        {
          available: false,
          error:
            "Username must be 3-30 characters and can only contain letters, numbers, underscores, and hyphens without spaces.",
        },
        { status: 400 }
      );
    }

    if (RESERVED_SLUGS.has(cleanUsername)) {
      return NextResponse.json(
        {
          available: false,
          error: `"${cleanUsername}" is a reserved system name. Please choose another handle.`,
        },
        { status: 200 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ available: true, isDemo: true });
    }

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from("profiles")
      .select("username")
      .ilike("username", escapeSqlLike(cleanUsername))
      .limit(1);

    if (error) {
      console.error("Profiles check error:", error.message);
      return NextResponse.json(
        { available: false, error: "Unable to verify username availability right now." },
        { status: 500 }
      );
    }

    const isTaken = Boolean(data && data.length > 0);
    return NextResponse.json({ available: !isTaken });
  } catch (err: any) {
    return NextResponse.json(
      { available: false, error: err.message || "Failed to check username." },
      { status: 500 }
    );
  }
}
