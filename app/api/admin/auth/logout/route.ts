import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import { ADMIN_COOKIE_NAME } from "@/lib/adminAuth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      await supabase.auth.signOut();
    } catch {
      // ignore Supabase signOut errors when clearing admin cookie
    }
  }

  const response = NextResponse.json({
    success: true,
    message: "Administrator session terminated.",
  });

  response.cookies.delete(ADMIN_COOKIE_NAME);
  return response;
}
