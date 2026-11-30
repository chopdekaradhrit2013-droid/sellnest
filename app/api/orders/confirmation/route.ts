import "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { getOrderById, getStoreBySlug } from "@/lib/dashboardService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get("order")?.trim() || "";
  const slug = searchParams.get("slug")?.trim().toLowerCase() || "";

  if (!orderId || !slug) {
    return NextResponse.json({ error: "Order reference and store slug are required." }, { status: 400 });
  }

  try {
    const { store, isUnpublished } = await getStoreBySlug(slug, false);
    if (!store || isUnpublished) {
      return NextResponse.json({ error: "Storefront not found." }, { status: 404 });
    }

    const order = await getOrderById(orderId, store.id);
    if (!order || order.store_id !== store.id) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      store,
      order,
    });
  } catch (err: any) {
    console.error("Order confirmation lookup error:", err);
    return NextResponse.json({ error: "Unable to load order confirmation." }, { status: 500 });
  }
}

