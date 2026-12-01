import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import {
  getSellerStore,
  createUpgradeRequest,
  getStoreUpgradeRequests,
} from "@/lib/dashboardService";
import { PlanId } from "@/lib/plans";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifyAdminAccess } from "@/lib/adminAuth";
import { notifyUpgradeSubmitted } from "@/lib/notificationService";
import { sanitizeExternalUrl } from "@/lib/utils";

export async function POST(request: NextRequest) {
  try {
    let authedUser: { id: string; email?: string; user_metadata?: any } | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
      authedUser = user;
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const {
      storeId,
      sellerName,
      sellerEmail,
      targetPlanId,
      billingCycle,
      paymentMethod,
      transactionReference,
      paymentDate,
      paymentProofUrl,
    } = body;

    const store = await getSellerStore(storeId || authedUser?.id || "seller-1");
    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    if (authedUser && store.seller_id !== authedUser.id) {
      return NextResponse.json(
        { error: "Forbidden. You do not own this store." },
        { status: 403 }
      );
    }

    if (!targetPlanId || (targetPlanId !== "starter" && targetPlanId !== "pro")) {
      return NextResponse.json(
        { error: "Invalid target plan selected. Choose 'starter' or 'pro'." },
        { status: 400 }
      );
    }

    if (
      !transactionReference ||
      typeof transactionReference !== "string" ||
      transactionReference.trim().length < 5
    ) {
      return NextResponse.json(
        { error: "Please enter a valid Transaction Reference / UTR (at least 5 characters)." },
        { status: 400 }
      );
    }

    if (typeof paymentProofUrl === "string" && paymentProofUrl.length > 2_500_000) {
      return NextResponse.json(
        { error: "Uploaded screenshot is too large. Please attach a smaller image under 2MB." },
        { status: 400 }
      );
    }

    const safeProofUrl = sanitizeExternalUrl(paymentProofUrl, true) || undefined;
    const resolvedSellerName =
      (typeof sellerName === "string" && sellerName.trim()) ||
      authedUser?.user_metadata?.full_name ||
      store.name ||
      "Seller";
    const resolvedSellerEmail =
      authedUser?.email ||
      (typeof sellerEmail === "string" && sellerEmail.trim()) ||
      store.email ||
      "";

    const { data: upgradeReq, error } = await createUpgradeRequest({
      store_id: store.id,
      store_name: store.name,
      seller_id: store.seller_id,
      seller_name: resolvedSellerName,
      seller_email: resolvedSellerEmail,
      target_plan_id: targetPlanId as PlanId,
      billing_cycle: billingCycle === "yearly" ? "yearly" : "monthly",
      payment_method: paymentMethod || "UPI Payment",
      transaction_reference: transactionReference.trim(),
      payment_date: paymentDate || new Date().toISOString().split("T")[0],
      payment_proof_url: safeProofUrl,
    });

    if (error || !upgradeReq) {
      return NextResponse.json({ error: error || "Failed to create upgrade request." }, { status: 400 });
    }

    try {
      await notifyUpgradeSubmitted({
        sellerId: store.seller_id,
        sellerName: resolvedSellerName,
        sellerEmail: resolvedSellerEmail,
        storeName: store.name,
        planName: targetPlanId.toUpperCase(),
        requestNumber: upgradeReq.request_number,
        amount: upgradeReq.amount,
      });
    } catch (notifErr) {
      console.warn("Upgrade notification error:", notifErr);
    }

    return NextResponse.json({
      success: true,
      request: upgradeReq,
      message:
        "Your upgrade request has been submitted successfully! Your plan upgrade will be processed within 24 hours after payment verification.",
    });
  } catch (err: any) {
    console.error("Upgrade request API error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to submit upgrade request." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeId = searchParams.get("storeId");

    const adminAuth = await verifyAdminAccess(request);
    let authedUserId: string | null = null;
    if (isSupabaseConfigured() && !adminAuth.isAdmin) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
      authedUserId = user.id;
    }

    const store = await getSellerStore(storeId || authedUserId || "seller-1");
    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    if (!adminAuth.isAdmin && authedUserId && store.seller_id !== authedUserId) {
      return NextResponse.json(
        { error: "Forbidden. You do not own this store." },
        { status: 403 }
      );
    }

    const requests = await getStoreUpgradeRequests(store.id);

    return NextResponse.json({
      success: true,
      requests,
    });
  } catch (err: any) {
    console.error("Get upgrade requests error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to fetch upgrade requests." },
      { status: 500 }
    );
  }
}
