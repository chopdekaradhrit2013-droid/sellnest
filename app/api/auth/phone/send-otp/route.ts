import { NextRequest, NextResponse } from "next/server";
import { sendPhoneOtp } from "@/lib/phoneAuth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { success: false, error: "Authentication required." },
          { status: 401 }
        );
      }
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const phone = body?.phone;

    if (!phone || typeof phone !== "string") {
      return NextResponse.json(
        { success: false, error: "Phone number is required." },
        { status: 400 }
      );
    }

    const result = await sendPhoneOtp(phone);
    const status = result.success ? 200 : result.status === "rate_limited" ? 429 : 400;
    return NextResponse.json(result, { status });
  } catch (err: any) {
    console.error("API send-otp error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to dispatch verification code." },
      { status: 500 }
    );
  }
}
