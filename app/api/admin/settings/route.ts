import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import { verifyAdminAccess } from "@/lib/adminAuth";
import { getPlatformSettings, updatePlatformSettings } from "@/lib/adminService";
import { PAYMENT_CONFIG } from "@/lib/paymentConfig";

export async function GET(request: NextRequest) {
  const auth = await verifyAdminAccess(request);
  if (!auth.isAdmin) {
    return NextResponse.json({ error: "Unauthorized. Super Admin access required." }, { status: 403 });
  }

  try {
    const settings = await getPlatformSettings();
    return NextResponse.json({ success: true, settings });
  } catch (err: any) {
    console.error("Get admin settings error:", err);
    return NextResponse.json({ error: err.message || "Failed to load settings." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminAccess(request);
  if (!auth.isAdmin) {
    return NextResponse.json({ error: "Unauthorized. Super Admin access required." }, { status: 403 });
  }

  try {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const adminEmail = auth.email || PAYMENT_CONFIG.supportEmail;

    if (
      body.support_email !== undefined &&
      (typeof body.support_email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.support_email.trim()))
    ) {
      return NextResponse.json({ error: "Please provide a valid support email address." }, { status: 400 });
    }

    if (body.processing_promise_hours !== undefined) {
      const hrs = Number(body.processing_promise_hours);
      if (!Number.isInteger(hrs) || hrs < 1 || hrs > 72) {
        return NextResponse.json(
          { error: "Processing turnaround promise must be a whole number between 1 and 72 hours." },
          { status: 400 }
        );
      }
    }

    const res = await updatePlatformSettings(body, adminEmail);
    if (!res.success) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      settings: res.settings,
      message: "Platform settings updated successfully.",
    });
  } catch (err: any) {
    console.error("Update admin settings error:", err);
    return NextResponse.json({ error: err.message || "Failed to update platform settings." }, { status: 500 });
  }
}

