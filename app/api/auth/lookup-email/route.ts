import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { escapeSqlLike } from "@/lib/utils";

const lookupRateMap = new Map<string, { count: number; windowStart: number }>();

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const now = Date.now();
    const rate = lookupRateMap.get(ip);
    if (rate && now - rate.windowStart < 60_000) {
      if (rate.count >= 30) {
        return NextResponse.json(
          { error: "Too many lookup attempts. Please wait a minute and try again." },
          { status: 429 }
        );
      }
      rate.count += 1;
    } else {
      lookupRateMap.set(ip, { count: 1, windowStart: now });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const identifier = body?.identifier;

    if (!identifier || typeof identifier !== "string") {
      return NextResponse.json(
        { error: "Username or email is required." },
        { status: 400 }
      );
    }

    const trimmed = identifier.trim().toLowerCase();

    // If identifier is already an email address, return directly
    if (trimmed.includes("@")) {
      return NextResponse.json({ email: trimmed, isEmail: true });
    }

    if (!/^[a-z0-9_-]{3,30}$/.test(trimmed)) {
      return NextResponse.json(
        { error: "Please enter a valid username or registered email address." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ email: `${trimmed}@sellnest.local`, isEmail: false });
    }

    const supabase = await createServerSupabaseClient();

    // 1. First try calling the RPC get_email_by_username
    const { data: rpcEmail, error: rpcError } = await supabase.rpc(
      "get_email_by_username",
      { p_username: trimmed }
    );

    if (!rpcError && rpcEmail) {
      return NextResponse.json({ email: rpcEmail, isEmail: false });
    }

    // 2. Fallback to direct query on profiles table with escaped LIKE wildcards
    const { data: profile } = await supabase
      .from("profiles")
      .select("email")
      .ilike("username", escapeSqlLike(trimmed))
      .maybeSingle();

    if (profile && profile.email) {
      return NextResponse.json({ email: profile.email, isEmail: false });
    }

    return NextResponse.json(
      { error: "No account found with this username. Please check spelling or use your registered email." },
      { status: 404 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to resolve username to email." },
      { status: 500 }
    );
  }
}
