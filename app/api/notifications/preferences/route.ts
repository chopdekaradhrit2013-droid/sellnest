import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import {
  getSellerNotificationPreferences,
  updateSellerNotificationPreferences,
} from "@/lib/notificationService";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { NotificationPreferences } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    let sellerId = searchParams.get("sellerId") || "seller-1";

    if (isSupabaseConfigured()) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
      sellerId = user.id;
    }

    const preferences = await getSellerNotificationPreferences(sellerId);
    return NextResponse.json({ success: true, preferences });
  } catch (err: any) {
    console.error("Get notification preferences error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load preferences." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    let sellerId = typeof body?.sellerId === "string" && body.sellerId ? body.sellerId : "seller-1";

    if (isSupabaseConfigured()) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
      sellerId = user.id;
    }

    const allowedUpdates: Partial<NotificationPreferences> = {};
    if (typeof body?.email_new_orders === "boolean") {
      allowedUpdates.email_new_orders = body.email_new_orders;
    }
    if (typeof body?.email_order_status === "boolean") {
      allowedUpdates.email_order_status = body.email_order_status;
    }
    if (typeof body?.email_stock_alerts === "boolean") {
      allowedUpdates.email_stock_alerts = body.email_stock_alerts;
    }
    if (typeof body?.email_subscription === "boolean") {
      allowedUpdates.email_subscription = body.email_subscription;
    }
    if (typeof body?.in_app_notifications === "boolean") {
      allowedUpdates.in_app_notifications = body.in_app_notifications;
    }

    const preferences = await updateSellerNotificationPreferences(sellerId, allowedUpdates);
    return NextResponse.json({
      success: true,
      preferences,
      message: "Notification preferences saved.",
    });
  } catch (err: any) {
    console.error("Update notification preferences error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to save preferences." },
      { status: 500 }
    );
  }
}
