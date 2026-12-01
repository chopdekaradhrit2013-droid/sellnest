import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

import {
  getStoreBySlug,
  getStoreProducts,
  getStoreSubscription,
} from "@/lib/dashboardService";
import { getStorePlanLockStatus } from "@/lib/planExpiry";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";
import { escapeSqlLike } from "@/lib/utils";
import { Store } from "@/lib/types";
import { StoreSubscription } from "@/lib/plans";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get("slug") || "").trim().toLowerCase();
    const requestedDraft = searchParams.get("preview") === "draft";

    if (!slug) {
      return NextResponse.json({ error: "Store slug is required." }, { status: 400 });
    }

    if (!isSupabaseConfigured()) {
      const { store, isUnpublished } = await getStoreBySlug(slug, requestedDraft);
      if (!store) {
        return NextResponse.json({ store: null, products: [], isUnpublished: false, isPlanExpiredLocked: false });
      }

      const sub = await getStoreSubscription(store.id, store.seller_id);
      const lockStatus = getStorePlanLockStatus(store, sub);

      if (lockStatus.isLocked) {
        return NextResponse.json({
          store: {
            id: store.id,
            name: store.name,
            slug: store.slug,
            logo_url: store.logo_url,
            is_published: store.is_published,
          },
          products: [],
          isUnpublished: false,
          isPlanExpiredLocked: true,
          isOwnerPreview: false,
        });
      }

      if (isUnpublished || (!store.is_published && !requestedDraft)) {
        return NextResponse.json({
          store: {
            id: store.id,
            name: store.name,
            slug: store.slug,
            logo_url: store.logo_url,
            description: store.description,
            whatsapp_number: store.whatsapp_number,
            is_published: store.is_published,
          },
          products: [],
          isUnpublished: true,
          isPlanExpiredLocked: false,
          isOwnerPreview: false,
        });
      }

      const products = await getStoreProducts(store.id);
      return NextResponse.json({
        store,
        products,
        isUnpublished: false,
        isPlanExpiredLocked: false,
        isOwnerPreview: requestedDraft,
      });
    }

    // Live Supabase path
    const serviceClient = await createServiceRoleSupabaseClient();
    const { data: storeRow, error: storeErr } = await serviceClient
      .from("stores")
      .select("*")
      .ilike("slug", escapeSqlLike(slug))
      .maybeSingle();

    if (storeErr || !storeRow) {
      const fallback = await getStoreBySlug(slug, requestedDraft);
      if (!fallback.store) {
        return NextResponse.json({
          store: null,
          products: [],
          isUnpublished: false,
          isPlanExpiredLocked: false,
        });
      }
      const sub = await getStoreSubscription(fallback.store.id, fallback.store.seller_id);
      const lockStatus = getStorePlanLockStatus(fallback.store, sub);
      if (lockStatus.isLocked) {
        return NextResponse.json({
          store: {
            id: fallback.store.id,
            name: fallback.store.name,
            slug: fallback.store.slug,
            logo_url: fallback.store.logo_url,
            is_published: fallback.store.is_published,
          },
          products: [],
          isUnpublished: false,
          isPlanExpiredLocked: true,
          isOwnerPreview: false,
        });
      }
      const products = await getStoreProducts(fallback.store.id);
      return NextResponse.json({
        store: fallback.store,
        products,
        isUnpublished: Boolean(fallback.isUnpublished),
        isPlanExpiredLocked: false,
        isOwnerPreview: requestedDraft,
      });
    }

    const store = storeRow as Store;

    let canPreviewDraft = false;
    if (requestedDraft) {
      try {
        const authClient = await createServerSupabaseClient();
        const {
          data: { user },
        } = await authClient.auth.getUser();
        if (user && user.id === store.seller_id) {
          canPreviewDraft = true;
        }
      } catch {
        canPreviewDraft = false;
      }
    }

    // Fetch subscription with privileged server client so RLS never hides expiry state from public check
    const { data: subRow } = await serviceClient
      .from("subscriptions")
      .select("*")
      .eq("store_id", store.id)
      .maybeSingle();

    const lockStatus = getStorePlanLockStatus(store, (subRow as StoreSubscription | null) || null);
    if (lockStatus.isLocked) {
      return NextResponse.json({
        store: {
          id: store.id,
          name: store.name,
          slug: store.slug,
          logo_url: store.logo_url,
          is_published: store.is_published,
        },
        products: [],
        isUnpublished: false,
        isPlanExpiredLocked: true,
        isOwnerPreview: false,
      });
    }

    if (!store.is_published && !canPreviewDraft) {
      return NextResponse.json({
        store: {
          id: store.id,
          name: store.name,
          slug: store.slug,
          logo_url: store.logo_url,
          description: store.description,
          whatsapp_number: store.whatsapp_number,
          is_published: store.is_published,
        },
        products: [],
        isUnpublished: true,
        isPlanExpiredLocked: false,
        isOwnerPreview: false,
      });
    }

    const effectiveStore: Store =
      canPreviewDraft && store.draft_settings
        ? { ...store, ...store.draft_settings }
        : store;

    const products = await getStoreProducts(store.id);

    return NextResponse.json({
      store: effectiveStore,
      products,
      isUnpublished: false,
      isPlanExpiredLocked: false,
      isOwnerPreview: canPreviewDraft,
    });
  } catch (err: any) {
    console.error("Public store route error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to load storefront." },
      { status: 500 }
    );
  }
}

