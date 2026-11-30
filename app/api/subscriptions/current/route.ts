import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import {
  getSellerStore,
  getStoreSubscription,
  getStoreProducts,
  getBillingInvoices,
} from "@/lib/dashboardService";
import { getPlanConfig, canAddProduct } from "@/lib/plans";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifyAdminAccess } from "@/lib/adminAuth";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeIdParam = searchParams.get("storeId");
    const sellerIdParam = searchParams.get("sellerId");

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

    const store = await getSellerStore(
      storeIdParam || authedUserId || sellerIdParam || "seller-1"
    );
    if (!store) {
      return NextResponse.json({ error: "No store found." }, { status: 404 });
    }

    if (!adminAuth.isAdmin && authedUserId && store.seller_id !== authedUserId) {
      return NextResponse.json(
        { error: "Forbidden. You do not have access to this store's billing." },
        { status: 403 }
      );
    }

    const subscription = await getStoreSubscription(store.id, store.seller_id);
    const planConfig = getPlanConfig(subscription.plan_id);
    const products = await getStoreProducts(store.id);
    const invoices = await getBillingInvoices(store.id);

    const check = canAddProduct(subscription.plan_id, products.length);

    return NextResponse.json({
      success: true,
      subscription,
      plan: planConfig,
      usage: {
        productsCount: products.length,
        maxProducts: Number.isFinite(planConfig.limits.maxProducts)
          ? planConfig.limits.maxProducts
          : null,
        isAtProductLimit: !check.allowed,
        canAddProduct: check.allowed,
      },
      invoices,
    });
  } catch (err: any) {
    console.error("Subscription current API error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve subscription." },
      { status: 500 }
    );
  }
}
