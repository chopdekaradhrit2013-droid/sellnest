import { Store, Product } from "./types";
import {
  getStoreBySlug,
  getStoreProducts,
  getStoreSubscription,
} from "./dashboardService";
import { getStorePlanLockStatus } from "./planExpiry";

export interface PublicStoreLoadResult {
  store: Store | null;
  products: Product[];
  isUnpublished: boolean;
  isPlanExpiredLocked: boolean;
  isOwnerPreview: boolean;
}

/**
 * Load a public storefront via `/api/store/public` (which runs with server
 * privileges so subscription expiry checks bypass anon RLS) with a local
 * fallback if running offline or in demo mode.
 */
export async function loadPublicStorefront(
  slug: string,
  previewDraft = false
): Promise<PublicStoreLoadResult> {
  const cleanSlug = (slug || "").trim().toLowerCase();
  if (!cleanSlug) {
    return {
      store: null,
      products: [],
      isUnpublished: false,
      isPlanExpiredLocked: false,
      isOwnerPreview: false,
    };
  }

  try {
    const query = new URLSearchParams({ slug: cleanSlug });
    if (previewDraft) query.set("preview", "draft");

    const res = await fetch(`/api/store/public?${query.toString()}`, {
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      return {
        store: (data.store as Store | null) || null,
        products: Array.isArray(data.products) ? (data.products as Product[]) : [],
        isUnpublished: Boolean(data.isUnpublished),
        isPlanExpiredLocked: Boolean(data.isPlanExpiredLocked),
        isOwnerPreview: Boolean(data.isOwnerPreview),
      };
    }
  } catch {
    // Fall through to client helper fallback
  }

  const { store, isUnpublished } = await getStoreBySlug(cleanSlug, previewDraft);
  if (!store) {
    return {
      store: null,
      products: [],
      isUnpublished: false,
      isPlanExpiredLocked: false,
      isOwnerPreview: false,
    };
  }

  const sub = await getStoreSubscription(store.id, store.seller_id);
  const lockStatus = getStorePlanLockStatus(store, sub);

  if (lockStatus.isLocked) {
    return {
      store: {
        ...store,
        installed_components: [],
      },
      products: [],
      isUnpublished: false,
      isPlanExpiredLocked: true,
      isOwnerPreview: false,
    };
  }

  if (isUnpublished || (!store.is_published && !previewDraft)) {
    return {
      store,
      products: [],
      isUnpublished: true,
      isPlanExpiredLocked: false,
      isOwnerPreview: false,
    };
  }

  const products = await getStoreProducts(store.id);
  return {
    store,
    products,
    isUnpublished: false,
    isPlanExpiredLocked: false,
    isOwnerPreview: previewDraft,
  };
}

