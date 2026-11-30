import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import {
  getSellerStore,
  getStoreSubscription,
  changeStorePlan,
  getStoreProducts,
} from "@/lib/dashboardService";
import { PlanId, getPlanConfig, PLANS } from "@/lib/plans";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifyAdminAccess } from "@/lib/adminAuth";

const PLAN_RANK: Record<PlanId, number> = { free: 0, starter: 1, pro: 2 };

export async function POST(request: NextRequest) {
  try {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const { planId, storeId } = body;

    const validPlans: PlanId[] = ["free", "starter", "pro"];
    if (!planId || !validPlans.includes(planId)) {
      return NextResponse.json(
        { error: "Invalid plan selected. Choose 'free', 'starter', or 'pro'." },
        { status: 400 }
      );
    }

    const adminAuth = await verifyAdminAccess(request);
    let userId: string | null = null;

    if (isSupabaseConfigured() && !adminAuth.isAdmin) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { error: "Authentication required to change subscription plan." },
          { status: 401 }
        );
      }
      userId = user.id;
    }

    const targetLookup = userId || storeId;
    if (!targetLookup) {
      return NextResponse.json({ error: "Store identifier is required." }, { status: 400 });
    }

    const store = await getSellerStore(storeId || targetLookup);
    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    if (!adminAuth.isAdmin && userId && store.seller_id !== userId) {
      return NextResponse.json(
        { error: "Forbidden. You do not own this store." },
        { status: 403 }
      );
    }

    const currentSub = await getStoreSubscription(store.id, store.seller_id);
    if (currentSub.plan_id === planId) {
      return NextResponse.json(
        { error: `You are already subscribed to the ${PLANS[planId as PlanId].name} plan.` },
        { status: 400 }
      );
    }

    // Sellers cannot self-upgrade to paid plans without manual payment + admin verification
    if (!adminAuth.isAdmin && PLAN_RANK[planId as PlanId] > PLAN_RANK[currentSub.plan_id]) {
      return NextResponse.json(
        {
          error:
            "Upgrades to Starter or Pro require payment verification. Please submit an upgrade request with your UTR reference.",
        },
        { status: 403 }
      );
    }

    const products = await getStoreProducts(store.id);
    const targetPlan = getPlanConfig(planId);
    const exceedsLimit = products.length > targetPlan.limits.maxProducts;

    const { data: updatedSub, error: updateErr } = await changeStorePlan(
      store.id,
      store.seller_id,
      planId,
      { skipInvoice: planId === "free" || PLAN_RANK[planId as PlanId] < PLAN_RANK[currentSub.plan_id] }
    );

    if (updateErr || !updatedSub) {
      return NextResponse.json(
        { error: updateErr || "Failed to update subscription." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      subscription: updatedSub,
      plan: targetPlan,
      exceedsLimit,
      productsCount: products.length,
      maxAllowed: Number.isFinite(targetPlan.limits.maxProducts)
        ? targetPlan.limits.maxProducts
        : null,
      message: exceedsLimit
        ? `Switched to ${targetPlan.name} plan. Note: You have ${products.length} products, which exceeds the ${targetPlan.name} limit (${targetPlan.limits.maxProducts}). Existing products remain online, but you cannot add new products until you upgrade or reduce your catalog.`
        : `Successfully switched to the ${targetPlan.name} plan!`,
    });
  } catch (err: any) {
    console.error("Change plan API error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to change subscription plan." },
      { status: 500 }
    );
  }
}
