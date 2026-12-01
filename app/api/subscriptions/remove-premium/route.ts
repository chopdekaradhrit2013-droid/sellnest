import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import {
  getSellerStore,
  removeStorePremiumComponents,
} from "@/lib/dashboardService";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    let authedUserId: string | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
      authedUserId = user.id;
    }

    const store = await getSellerStore(body?.storeId || authedUserId || "seller-1");
    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    if (authedUserId && store.seller_id !== authedUserId) {
      return NextResponse.json(
        { error: "Forbidden. You do not own this store." },
        { status: 403 }
      );
    }

    const { store: updatedStore, subscription, error } = await removeStorePremiumComponents(
      store.id,
      store.seller_id
    );

    if (error || !updatedStore) {
      return NextResponse.json(
        { error: error || "Failed to remove premium components." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      store: updatedStore,
      subscription,
      message:
        "All premium components have been removed and your storefront is now live on the Free plan.",
    });
  } catch (err: any) {
    console.error("Remove premium components error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to remove premium components." },
      { status: 500 }
    );
  }
}

