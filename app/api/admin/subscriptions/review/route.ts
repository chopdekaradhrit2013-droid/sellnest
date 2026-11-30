import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import { reviewUpgradeRequest } from "@/lib/dashboardService";
import { logAdminAction } from "@/lib/adminService";
import { PAYMENT_CONFIG } from "@/lib/paymentConfig";
import { verifyAdminAccess } from "@/lib/adminAuth";

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAdminAccess(request);
    if (!auth.isAdmin) {
      return NextResponse.json(
        { error: "Unauthorized. Only authorized administrators can approve or reject upgrade requests." },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const { requestId, action, rejectionReason } = body;
    const reviewerEmail = auth.email || PAYMENT_CONFIG.supportEmail;

    if (!requestId) {
      return NextResponse.json({ error: "Request ID is required." }, { status: 400 });
    }

    if (action !== "approve" && action !== "reject") {
      return NextResponse.json(
        { error: "Invalid action. Must be 'approve' or 'reject'." },
        { status: 400 }
      );
    }

    const result = await reviewUpgradeRequest(
      requestId,
      action,
      reviewerEmail,
      rejectionReason
    );

    if (!result.success || result.error) {
      return NextResponse.json(
        { error: result.error || "Failed to review upgrade request." },
        { status: 400 }
      );
    }

    await logAdminAction({
      admin_email: reviewerEmail,
      admin_id: auth.userId,
      action: action === "approve" ? "upgrade.approve" : "upgrade.reject",
      target_type: "upgrade_request",
      target_id: result.request?.id || requestId,
      target_name: result.request?.request_number || result.request?.store_name || requestId,
      reason:
        action === "approve"
          ? `Approved ${result.request?.target_plan_id?.toUpperCase()} upgrade (UTR: ${result.request?.transaction_reference})`
          : rejectionReason || result.request?.rejection_reason,
    });

    return NextResponse.json({
      success: true,
      action,
      request: result.request,
      message:
        action === "approve"
          ? `Upgrade request approved! The seller's store subscription has been activated.`
          : `Upgrade request rejected. The seller has been notified with the reason.`,
    });
  } catch (err: any) {
    console.error("Admin review API error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to process review action." },
      { status: 500 }
    );
  }
}
