import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Store, Product, Order, Customer, DashboardStats } from "./types";
import {
  PlanId,
  StoreSubscription,
  BillingInvoice,
  SubscriptionUpgradeRequest,
  getPlanConfig,
  canAddProduct,
  canUseTheme,
  canUseComponent,
} from "./plans";
import { TRENDING_21ST_COMPONENTS } from "./trendingComponents21st";
import {
  isSubscriptionExpired,
  buildFreeTierComponentSanitization,
} from "./planExpiry";
import { notifyUpgradeReviewed, notifyOrderStatusChanged } from "./notificationService";
import { escapeSqlLike, sanitizeExternalUrl } from "./utils";
import {
  getRegisteredServerSupabaseClient,
  readServerJsonFile,
  writeServerJsonFile,
} from "./runtimeBridge";

async function getSupabaseClient() {
  if (typeof window === "undefined") {
    const serverClient = await getRegisteredServerSupabaseClient();
    if (serverClient) return serverClient;
  }
  return createClient();
}

// LocalStorage keys for fallback mode
const STORAGE_STORE = "sellnest_local_store";
const STORAGE_PRODUCTS = "sellnest_local_products";
const STORAGE_PRODUCTS_INIT = "sellnest_local_products_initialized";
const STORAGE_ORDERS = "sellnest_local_orders";
const STORAGE_CUSTOMERS = "sellnest_local_customers";
const STORAGE_SUBSCRIPTION = "sellnest_local_subscription";
const STORAGE_SUBSCRIPTIONS_MAP = "sellnest_local_subscriptions_map";
const STORAGE_INVOICES = "sellnest_local_invoices";
const STORAGE_UPGRADE_REQUESTS = "sellnest_local_upgrade_requests";

// In-memory store for server-side route handler executions when Supabase is in fallback mode
const serverDataCache: Record<string, any> = {};

export function isUuid(val?: string | null): boolean {
  if (!val) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

export const STARTER_SAMPLE_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    store_id: "demo-store-1",
    name: "Wild Yeast Country Sourdough",
    description: "36-hour slow fermented wholewheat sourdough batard with a blistered crust and open crumb. Made with 100% stoneground flour, pure mineral water and sea salt.",
    price: 320,
    category: "Artisan Breads",
    stock_quantity: 12,
    is_active: true,
    is_eggless: true,
    image_url: "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=800&q=80",
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "prod-2",
    store_id: "demo-store-1",
    name: "Pistachio & Rose Cruffin",
    description: "Laminated flaky viennoiserie pastry filled with roasted pistachio praline and rosewater curd, dusted with freeze-dried raspberry powder.",
    price: 240,
    category: "Viennoiserie",
    stock_quantity: 18,
    is_active: true,
    is_eggless: false,
    image_url: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "prod-3",
    store_id: "demo-store-1",
    name: "Classic Burnt Basque Cheesecake (650g)",
    description: "Caramelized mahogany crust with an ultra-creamy, molten vanilla bean center. Handcrafted with Philadelphia cream cheese and Madagascar Bourbon vanilla.",
    price: 1250,
    category: "Celebration Cakes",
    stock_quantity: 6,
    is_active: true,
    is_eggless: false,
    image_url: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80",
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "prod-4",
    store_id: "demo-store-1",
    name: "Brown Butter Pecan Blondies (4 pcs)",
    description: "Chewy, nutty brown-butter squares scented with cardamom and Maldon sea salt flakes. Perfectly dense and rich.",
    price: 380,
    category: "Cookies & Treats",
    stock_quantity: 14,
    is_active: true,
    is_eggless: true,
    image_url: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80",
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

function getLocalData<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") {
    // Safe server-side disk persistence fallback - read disk first so multi-request updates stay fresh
    const diskData = readServerJsonFile<T>(key);
    if (diskData !== undefined) {
      serverDataCache[key] = diskData;
      return diskData;
    }

    if (serverDataCache[key] !== undefined) {
      return serverDataCache[key];
    }

    if (key === STORAGE_PRODUCTS) {
      if (serverDataCache[STORAGE_PRODUCTS_INIT]) {
        return [] as any;
      }
      serverDataCache[STORAGE_PRODUCTS_INIT] = true;
      serverDataCache[key] = [...STARTER_SAMPLE_PRODUCTS];
      return serverDataCache[key];
    }
    return defaultValue;
  }
  try {
    const item = localStorage.getItem(key);
    if (item !== null) {
      return JSON.parse(item);
    }
    if (key === STORAGE_PRODUCTS) {
      if (localStorage.getItem(STORAGE_PRODUCTS_INIT) === "true") {
        return [] as any;
      }
      localStorage.setItem(STORAGE_PRODUCTS_INIT, "true");
      localStorage.setItem(key, JSON.stringify(STARTER_SAMPLE_PRODUCTS));
      return STARTER_SAMPLE_PRODUCTS as any;
    }
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

function setLocalData<T>(key: string, value: T): void {
  if (typeof window === "undefined") {
    serverDataCache[key] = value;
    if (key === STORAGE_PRODUCTS) {
      serverDataCache[STORAGE_PRODUCTS_INIT] = true;
    }
    writeServerJsonFile(key, value);
    return;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (key === STORAGE_PRODUCTS) {
      localStorage.setItem(STORAGE_PRODUCTS_INIT, "true");
    }
  } catch (err) {
    console.error("LocalStorage write error:", err);
  }
}

// ==============================================================================
// 1. STORE OPERATIONS
// ==============================================================================

export async function getSellerStore(sellerId: string, userMetadata?: any): Promise<Store | null> {
  if (!isSupabaseConfigured()) {
    let localStore = getLocalData<Store | null>(STORAGE_STORE, null);
    if (!localStore) {
      localStore = {
        id: "demo-store-1",
        seller_id: sellerId,
        name: userMetadata?.full_name || "The Butter Room",
        slug: userMetadata?.username || "thebutterroom",
        description: "Small-batch artisanal sourdough, viennoiserie & celebration bakes in Bengaluru.",
        logo_url: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=200&q=80",
        banner_url: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80",
        email: userMetadata?.email || "maker@thebutterroom.in",
        phone: "+91 98765 43210",
        whatsapp_number: "+91 98765 43210",
        theme: "lavender",
        accent_color: "#7C3AED",
        currency: "INR",
        is_published: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setLocalData(STORAGE_STORE, localStore);
    }
    return localStore;
  }

  const supabase = await getSupabaseClient();
  const sellerIsUuid = isUuid(sellerId);

  let store: any = null;
  if (sellerIsUuid) {
    const { data } = await supabase
      .from("stores")
      .select("*")
      .or(`seller_id.eq.${sellerId},id.eq.${sellerId}`)
      .maybeSingle();
    store = data;
  } else {
    const { data } = await supabase
      .from("stores")
      .select("*")
      .ilike("slug", escapeSqlLike(sellerId))
      .maybeSingle();
    store = data;
  }

  if (store) {
    return store as Store;
  }

  if (userMetadata?.username && sellerIsUuid) {
    // Auto-create default store if not exists
    const newStore: Partial<Store> = {
      seller_id: sellerId,
      name: userMetadata.full_name || "My Store",
      slug: userMetadata.username.toLowerCase(),
      description: `Welcome to ${userMetadata.full_name || "My Store"} on SellNest.`,
      email: userMetadata.email,
      whatsapp_number: userMetadata.whatsapp_number || "",
      theme: "modern",
      accent_color: "#7C3AED",
      currency: "INR",
      is_published: true,
    };

    const { data: created, error: createErr } = await supabase
      .from("stores")
      .insert(newStore)
      .select()
      .single();

    if (!createErr && created) {
      return created as Store;
    }
  }

  // Graceful fallback only for explicit demo/test identifiers
  if (sellerId === "seller-1" || sellerId === "demo-store-1" || sellerId === "thebutterroom") {
    let localStore = getLocalData<Store | null>(STORAGE_STORE, null);
    if (!localStore) {
      localStore = {
        id: "demo-store-1",
        seller_id: "seller-1",
        name: "The Butter Room",
        slug: "thebutterroom",
        description: "Small-batch artisanal sourdough, viennoiserie & celebration bakes in Bengaluru.",
        logo_url: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=200&q=80",
        banner_url: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80",
        email: "maker@thebutterroom.in",
        phone: "+91 98765 43210",
        whatsapp_number: "+91 98765 43210",
        theme: "modern",
        accent_color: "#7C3AED",
        secondary_color: "#4F46E5",
        font_family: "sans",
        currency: "INR",
        is_published: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setLocalData(STORAGE_STORE, localStore);
    }
    return localStore;
  }

  return null;
}

function enforcePlanOnStoreUpdates(
  planId: PlanId,
  updates: Partial<Store>
): Partial<Store> {
  const plan = getPlanConfig(planId);
  const sanitized: Partial<Store> = { ...updates };

  if (sanitized.theme && !canUseTheme(plan.id, sanitized.theme)) {
    sanitized.theme = "modern";
  }

  if (!plan.limits.customBranding) {
    if (sanitized.accent_color !== undefined) sanitized.accent_color = "#7C3AED";
    if (sanitized.secondary_color !== undefined) sanitized.secondary_color = "#4F46E5";
    if (sanitized.font_family !== undefined) sanitized.font_family = "sans";
  }

  if (sanitized.selected_hero && sanitized.selected_hero !== "default") {
    const heroComp = TRENDING_21ST_COMPONENTS.find((c) => c.id === sanitized.selected_hero);
    if (!heroComp || !canUseComponent(plan.id, heroComp.requiredPlan)) {
      sanitized.selected_hero = "default";
    }
  }

  if (Array.isArray(sanitized.installed_components)) {
    sanitized.installed_components = sanitized.installed_components.filter((id) => {
      const comp = TRENDING_21ST_COMPONENTS.find((c) => c.id === id);
      return comp ? canUseComponent(plan.id, comp.requiredPlan) : false;
    });
  }

  if (sanitized.draft_settings && typeof sanitized.draft_settings === "object") {
    sanitized.draft_settings = enforcePlanOnStoreUpdates(
      plan.id,
      sanitized.draft_settings as Partial<Store>
    ) as any;
  }

  return sanitized;
}

export async function updateStore(storeId: string, updates: Partial<Store>): Promise<{ data: Store | null; error: string | null }> {
  const sub = await getStoreSubscription(storeId);
  const effectivePlanId: PlanId = isSubscriptionExpired(sub) ? "free" : sub.plan_id;
  const safeUpdates = enforcePlanOnStoreUpdates(effectivePlanId, updates);

  if (!isSupabaseConfigured() || !isUuid(storeId)) {
    const current = getLocalData<Store | null>(STORAGE_STORE, null);
    if (!current) return { data: null, error: "Store not found" };
    const updated = { ...current, ...safeUpdates, updated_at: new Date().toISOString() };
    setLocalData(STORAGE_STORE, updated);
    return { data: updated, error: null };
  }

  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("stores")
    .update({ ...safeUpdates, updated_at: new Date().toISOString() })
    .eq("id", storeId)
    .select()
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as Store, error: null };
}

export async function saveStoreDraft(
  storeId: string,
  draft: Partial<Store>
): Promise<{ data: Store | null; error: string | null }> {
  return updateStore(storeId, {
    draft_settings: draft as any,
  });
}

export async function publishStore(
  storeId: string,
  applyDraft?: Partial<Store>
): Promise<{ data: Store | null; error: string | null }> {
  const updates: Partial<Store> = {
    is_published: true,
    draft_settings: null,
  };

  if (applyDraft) {
    if (applyDraft.name) updates.name = applyDraft.name;
    if (applyDraft.slug) updates.slug = applyDraft.slug;
    if (applyDraft.description !== undefined) updates.description = applyDraft.description;
    if (applyDraft.logo_url !== undefined) updates.logo_url = applyDraft.logo_url;
    if (applyDraft.banner_url !== undefined) updates.banner_url = applyDraft.banner_url;
    if (applyDraft.theme) updates.theme = applyDraft.theme;
    if (applyDraft.accent_color) updates.accent_color = applyDraft.accent_color;
    if (applyDraft.secondary_color !== undefined) updates.secondary_color = applyDraft.secondary_color;
    if (applyDraft.font_family) updates.font_family = applyDraft.font_family;
    if (applyDraft.announcement !== undefined) updates.announcement = applyDraft.announcement;
    if (applyDraft.whatsapp_number !== undefined) updates.whatsapp_number = applyDraft.whatsapp_number;
    if (applyDraft.social_links !== undefined) updates.social_links = applyDraft.social_links;
    if (applyDraft.selected_hero !== undefined) updates.selected_hero = applyDraft.selected_hero;
    if (applyDraft.installed_components !== undefined) updates.installed_components = applyDraft.installed_components;
  }

  return updateStore(storeId, updates);
}

export async function unpublishStore(
  storeId: string
): Promise<{ data: Store | null; error: string | null }> {
  return updateStore(storeId, {
    is_published: false,
  });
}

export async function getStoreBySlug(
  slug: string,
  previewDraft = false
): Promise<{ store: Store | null; isUnpublished?: boolean }> {
  const cleanSlug = slug.toLowerCase().trim();

  if (!isSupabaseConfigured()) {
    let localStore = getLocalData<Store | null>(STORAGE_STORE, null);
    if (!localStore) {
      localStore = {
        id: "demo-store-1",
        seller_id: "seller-1",
        name: "The Butter Room",
        slug: cleanSlug || "thebutterroom",
        description: "Small-batch artisanal sourdough, viennoiserie & celebration bakes in Bengaluru.",
        logo_url: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=200&q=80",
        banner_url: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80",
        email: "maker@thebutterroom.in",
        phone: "+91 98765 43210",
        whatsapp_number: "+91 98765 43210",
        theme: "modern",
        accent_color: "#7C3AED",
        secondary_color: "#4F46E5",
        font_family: "sans",
        currency: "INR",
        is_published: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setLocalData(STORAGE_STORE, localStore);
    }

    if (previewDraft && localStore.draft_settings) {
      return {
        store: {
          ...localStore,
          ...localStore.draft_settings,
        },
      };
    }

    if (!localStore.is_published && !previewDraft) {
      return { store: localStore, isUnpublished: true };
    }

    return { store: localStore };
  }

  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .ilike("slug", escapeSqlLike(cleanSlug))
    .maybeSingle();

  if (error || !data) {
    if (cleanSlug === "thebutterroom" || !cleanSlug) {
      let localStore = getLocalData<Store | null>(STORAGE_STORE, null);
      if (!localStore) {
        localStore = {
          id: "demo-store-1",
          seller_id: "seller-1",
          name: "The Butter Room",
          slug: "thebutterroom",
          description: "Small-batch artisanal sourdough, viennoiserie & celebration bakes in Bengaluru.",
          logo_url: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=200&q=80",
          banner_url: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80",
          email: "maker@thebutterroom.in",
          phone: "+91 98765 43210",
          whatsapp_number: "+91 98765 43210",
          theme: "modern",
          accent_color: "#7C3AED",
          secondary_color: "#4F46E5",
          font_family: "sans",
          currency: "INR",
          is_published: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setLocalData(STORAGE_STORE, localStore);
      }
      if (!localStore.is_published && !previewDraft) {
        return { store: localStore, isUnpublished: true };
      }
      if (previewDraft && localStore.draft_settings) {
        return {
          store: {
            ...localStore,
            ...localStore.draft_settings,
          },
        };
      }
      return { store: localStore };
    }
    return { store: null };
  }

  const store = data as Store;

  if (!store.is_published && !previewDraft) {
    return { store, isUnpublished: true };
  }

  if (previewDraft && store.draft_settings) {
    return {
      store: {
        ...store,
        ...store.draft_settings,
      },
    };
  }

  return { store };
}

export async function getProductById(
  productId: string,
  storeId?: string
): Promise<Product | null> {
  if (!isSupabaseConfigured() || !isUuid(productId)) {
    const prods = getLocalData<Product[]>(STORAGE_PRODUCTS, []);
    const found = prods.find((p) => p.id === productId);
    return found || null;
  }

  const supabase = await getSupabaseClient();
  let query = supabase.from("products").select("*").eq("id", productId);
  if (storeId) {
    query = query.eq("store_id", storeId);
  }

  const { data, error } = await query.maybeSingle();
  if (error || !data) {
    return null;
  }
  return data as Product;
}

// ==============================================================================
// 2. PRODUCT CRUD OPERATIONS
// ==============================================================================

export async function getStoreProducts(storeId: string): Promise<Product[]> {
  if (!isSupabaseConfigured() || storeId === "demo-store-1") {
    return getLocalData<Product[]>(STORAGE_PRODUCTS, []);
  }

  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return (data || []) as Product[];
}

export async function createProduct(
  storeId: string,
  productData: Omit<Product, "id" | "store_id" | "created_at" | "updated_at">
): Promise<{ data: Product | null; error: string | null; limitReached?: boolean }> {
  // 1. Backend-enforced Plan Limits Check
  const currentProds = await getStoreProducts(storeId);
  const subscription = await getStoreSubscription(storeId);
  const planCheck = canAddProduct(subscription.plan_id, currentProds.length);

  if (!planCheck.allowed) {
    return {
      data: null,
      error: planCheck.reason || "Product limit reached for your current plan.",
      limitReached: true,
    };
  }

  if (!isSupabaseConfigured() || !isUuid(storeId)) {
    const products = getLocalData<Product[]>(STORAGE_PRODUCTS, []);
    const newProduct: Product = {
      ...productData,
      id: "prod-" + Date.now(),
      store_id: storeId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    products.unshift(newProduct);
    setLocalData(STORAGE_PRODUCTS, products);
    return { data: newProduct, error: null };
  }

  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("products")
    .insert({
      ...productData,
      store_id: storeId,
    })
    .select()
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as Product, error: null };
}

// ==============================================================================
// 4. SUBSCRIPTION & BILLING OPERATIONS
// ==============================================================================

export async function getStoreSubscription(
  storeId: string,
  sellerId = "seller-1"
): Promise<StoreSubscription> {
  const defaultFree: StoreSubscription = {
    id: "sub-" + storeId,
    store_id: storeId,
    plan_id: "free",
    status: "active",
    billing_cycle: "monthly",
    started_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const subsMap = getLocalData<Record<string, StoreSubscription>>(STORAGE_SUBSCRIPTIONS_MAP, {});
  const localSub = subsMap[storeId] || (storeId === "demo-store-1" ? getLocalData<StoreSubscription | null>(STORAGE_SUBSCRIPTION, null) : null);

  if (!isSupabaseConfigured() || !isUuid(storeId)) {
    if (localSub && localSub.store_id === storeId) {
      return localSub;
    }
    subsMap[storeId] = defaultFree;
    setLocalData(STORAGE_SUBSCRIPTIONS_MAP, subsMap);
    if (storeId === "demo-store-1") {
      setLocalData(STORAGE_SUBSCRIPTION, defaultFree);
    }
    return defaultFree;
  }

  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (!error && data) {
      const sub = data as StoreSubscription;
      subsMap[storeId] = sub;
      setLocalData(STORAGE_SUBSCRIPTIONS_MAP, subsMap);
      return sub;
    }
  } catch (err) {
    console.warn("Supabase fetch subscription error:", err);
  }

  if (localSub && localSub.store_id === storeId) {
    return localSub;
  }

  return defaultFree;
}

export async function changeStorePlan(
  storeId: string,
  sellerId: string,
  newPlanId: PlanId,
  options?: {
    billingCycle?: "monthly" | "yearly";
    customAmount?: number;
    paymentMethodLabel?: string;
    skipInvoice?: boolean;
  }
): Promise<{ data: StoreSubscription | null; error: string | null }> {
  const plan = getPlanConfig(newPlanId);
  const billingCycle = options?.billingCycle === "yearly" ? "yearly" : "monthly";
  const durationDays = billingCycle === "yearly" ? 365 : 30;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const invoiceAmount =
    typeof options?.customAmount === "number"
      ? options.customAmount
      : billingCycle === "yearly"
      ? plan.priceYearly
      : plan.priceMonthly;
  const paymentMethodLabel = options?.paymentMethodLabel || "Subscription Activation";

  const updated: StoreSubscription = {
    id: "sub-" + storeId,
    store_id: storeId,
    plan_id: newPlanId,
    status: "active",
    billing_cycle: billingCycle,
    started_at: now.toISOString(),
    expires_at: expiresAt,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };

  // Always update local persistent disk storage
  const subsMap = getLocalData<Record<string, StoreSubscription>>(STORAGE_SUBSCRIPTIONS_MAP, {});
  subsMap[storeId] = updated;
  setLocalData(STORAGE_SUBSCRIPTIONS_MAP, subsMap);
  if (storeId === "demo-store-1") {
    setLocalData(STORAGE_SUBSCRIPTION, updated);
    const localStore = getLocalData<Store | null>(STORAGE_STORE, null);
    if (localStore) {
      setLocalData(STORAGE_STORE, {
        ...localStore,
        plan_id: newPlanId,
        plan_expires_at: newPlanId === "free" ? null : expiresAt,
        updated_at: now.toISOString(),
      });
    }
  }

  const invNumber = `INV-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  if (!options?.skipInvoice && invoiceAmount > 0) {
    const invoices = getLocalData<BillingInvoice[]>(STORAGE_INVOICES, []);
    const newInvoice: BillingInvoice = {
      id: "inv-" + Date.now(),
      subscription_id: updated.id,
      store_id: storeId,
      invoice_number: invNumber,
      plan_id: newPlanId,
      amount: invoiceAmount,
      currency: "INR",
      status: "paid",
      payment_method: paymentMethodLabel,
      created_at: now.toISOString(),
    };
    invoices.unshift(newInvoice);
    setLocalData(STORAGE_INVOICES, invoices);
  }

  // If Supabase is configured and storeId is UUID, persist to Supabase
  if (isSupabaseConfigured() && isUuid(storeId)) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from("subscriptions")
      .upsert(
        {
          store_id: storeId,
          seller_id: sellerId,
          plan_id: newPlanId,
          status: "active",
          billing_cycle: billingCycle,
          started_at: now.toISOString(),
          expires_at: expiresAt,
          updated_at: now.toISOString(),
        },
        { onConflict: "store_id" }
      )
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    if (data) {
      updated.id = data.id;
      subsMap[storeId] = data as StoreSubscription;
      setLocalData(STORAGE_SUBSCRIPTIONS_MAP, subsMap);
    }

    const { error: storeSyncErr } = await supabase
      .from("stores")
      .update({
        plan_id: newPlanId,
        plan_expires_at: newPlanId === "free" ? null : expiresAt,
        updated_at: now.toISOString(),
      })
      .eq("id", storeId);

    if (storeSyncErr && storeSyncErr.message?.includes("plan_expires_at")) {
      await supabase
        .from("stores")
        .update({ plan_id: newPlanId, updated_at: now.toISOString() })
        .eq("id", storeId);
    }

    if (!options?.skipInvoice && invoiceAmount > 0) {
      await supabase.from("billing_invoices").insert({
        subscription_id: updated.id,
        store_id: storeId,
        seller_id: sellerId,
        invoice_number: invNumber,
        plan_id: newPlanId,
        amount: invoiceAmount,
        currency: "INR",
        status: "paid",
        payment_method: paymentMethodLabel,
      });
    }
  }

  return { data: updated, error: null };
}

/**
 * Strip all Starter/Pro premium components from a store and downgrade it cleanly
 * to the Free plan so the storefront goes back online without paid components.
 */
export async function removeStorePremiumComponents(
  storeId: string,
  sellerId: string
): Promise<{ store: Store | null; subscription: StoreSubscription | null; error: string | null }> {
  const currentStore = await getSellerStore(storeId);
  if (!currentStore) {
    return { store: null, subscription: null, error: "Store not found." };
  }

  const sanitized = buildFreeTierComponentSanitization(currentStore);
  const nowIso = new Date().toISOString();

  // Downgrade subscription to active free plan first
  const { data: updatedSub, error: subErr } = await changeStorePlan(storeId, sellerId, "free", {
    skipInvoice: true,
    paymentMethodLabel: "Downgrade (Removed Premium Components)",
  });
  if (subErr) {
    return { store: null, subscription: null, error: subErr };
  }

  if (!isSupabaseConfigured() || !isUuid(storeId)) {
    const localStore = getLocalData<Store | null>(STORAGE_STORE, currentStore);
    const updatedStore: Store = {
      ...(localStore || currentStore),
      selected_hero: sanitized.selected_hero || "default",
      installed_components: sanitized.installed_components || [],
      draft_settings: sanitized.draft_settings ?? null,
      plan_id: "free",
      plan_expires_at: null,
      updated_at: nowIso,
    };
    setLocalData(STORAGE_STORE, updatedStore);
    return { store: updatedStore, subscription: updatedSub, error: null };
  }

  const supabase = await getSupabaseClient();
  const payloadWithExpiry: Record<string, any> = {
    selected_hero: sanitized.selected_hero || "default",
    installed_components: sanitized.installed_components || [],
    draft_settings: sanitized.draft_settings ?? null,
    plan_id: "free",
    plan_expires_at: null,
    updated_at: nowIso,
  };

  let { data: updatedStore, error: storeErr } = await supabase
    .from("stores")
    .update(payloadWithExpiry)
    .eq("id", storeId)
    .select()
    .single();

  if (storeErr && storeErr.message?.includes("plan_expires_at")) {
    delete payloadWithExpiry.plan_expires_at;
    const retry = await supabase
      .from("stores")
      .update(payloadWithExpiry)
      .eq("id", storeId)
      .select()
      .single();
    updatedStore = retry.data;
    storeErr = retry.error;
  }

  if (storeErr) {
    return { store: null, subscription: updatedSub, error: storeErr.message };
  }

  return { store: updatedStore as Store, subscription: updatedSub, error: null };
}

export async function getBillingInvoices(storeId: string): Promise<BillingInvoice[]> {
  const localInvoices = getLocalData<BillingInvoice[]>(STORAGE_INVOICES, []);
  const matching = localInvoices.filter((i) => i.store_id === storeId);

  if (isSupabaseConfigured() && isUuid(storeId)) {
    try {
      const supabase = await getSupabaseClient();
      const { data, error } = await supabase
        .from("billing_invoices")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });

      if (!error && data && data.length > 0) {
        const map = new Map<string, BillingInvoice>();
        for (const inv of matching) {
          map.set(inv.invoice_number || inv.id, inv);
        }
        for (const inv of data as BillingInvoice[]) {
          map.set(inv.invoice_number || inv.id, inv);
        }
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
    } catch (err) {
      console.warn("Supabase billing invoices fallback:", err);
    }
  }

  if (matching.length === 0) {
    const initial: BillingInvoice = {
      id: "inv-welcome",
      store_id: storeId,
      invoice_number: "INV-2026-1001",
      plan_id: "free",
      amount: 0,
      currency: "INR",
      status: "paid",
      payment_method: "Account Creation",
      created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    localInvoices.unshift(initial);
    setLocalData(STORAGE_INVOICES, localInvoices);
    return [initial];
  }

  return matching;
}

// ==============================================================================
// 5. MANUAL PAYMENT UPGRADE REQUEST OPERATIONS (ADMIN VERIFICATION WORKFLOW)
// ==============================================================================

export interface CreateUpgradeRequestInput {
  store_id: string;
  store_name?: string;
  seller_id: string;
  seller_name: string;
  seller_email: string;
  target_plan_id: PlanId;
  amount?: number;
  billing_cycle?: "monthly" | "yearly";
  payment_method: string;
  transaction_reference: string;
  payment_date: string;
  payment_proof_url?: string;
}

export async function createUpgradeRequest(
  input: CreateUpgradeRequestInput
): Promise<{ data: SubscriptionUpgradeRequest | null; error: string | null }> {
  const {
    store_id,
    store_name = "My Store",
    seller_id,
    seller_name,
    seller_email,
    target_plan_id,
    payment_method,
    transaction_reference,
    payment_date,
    payment_proof_url,
  } = input;

  if (!target_plan_id || (target_plan_id !== "starter" && target_plan_id !== "pro")) {
    return { data: null, error: "Please select a valid paid plan (Starter or Pro)." };
  }

  const cleanRef = (transaction_reference || "").trim();
  if (!cleanRef || cleanRef.length < 5) {
    return {
      data: null,
      error: "Please enter a valid Transaction Reference / UTR (at least 5 characters).",
    };
  }

  const now = new Date();
  const currentSub = await getStoreSubscription(store_id, seller_id);
  const targetPlan = getPlanConfig(target_plan_id);
  const billingCycle = input.billing_cycle === "yearly" ? "yearly" : "monthly";
  const trustedAmount = billingCycle === "yearly" ? targetPlan.priceYearly : targetPlan.priceMonthly;
  const safeProofUrl = sanitizeExternalUrl(payment_proof_url, true) || undefined;

  if (currentSub.plan_id === target_plan_id && !isSubscriptionExpired(currentSub)) {
    return {
      data: null,
      error: `Your store is already active on the ${targetPlan.name} plan.`,
    };
  }

  // 1. Check for existing pending request for this store
  const existingRequests = await getStoreUpgradeRequests(store_id);
  const activePending = existingRequests.find((r) => r.status === "pending");
  if (activePending) {
    return {
      data: null,
      error: `You already have an upgrade request (${activePending.request_number}) pending verification. Our team will verify it within 24 hours.`,
    };
  }

  const requestNumber = `REQ-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const newRequest: SubscriptionUpgradeRequest = {
    id: "req-" + Date.now(),
    request_number: requestNumber,
    store_id,
    store_name,
    seller_id,
    seller_name: (seller_name || "").trim(),
    seller_email: (seller_email || "").trim(),
    current_plan_id: currentSub.plan_id,
    target_plan_id,
    billing_cycle: billingCycle,
    amount: trustedAmount,
    currency: "INR",
    payment_method,
    transaction_reference: cleanRef,
    payment_date: payment_date || now.toISOString().split("T")[0],
    payment_proof_url: safeProofUrl,
    status: "pending",
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };

  if (isSupabaseConfigured() && isUuid(store_id)) {
    try {
      const supabase = await getSupabaseClient();
      let { data, error } = await supabase
        .from("subscription_upgrade_requests")
        .insert({
          request_number: newRequest.request_number,
          store_id: newRequest.store_id,
          store_name: newRequest.store_name,
          seller_id: newRequest.seller_id,
          seller_name: newRequest.seller_name,
          seller_email: newRequest.seller_email,
          current_plan_id: newRequest.current_plan_id,
          target_plan_id: newRequest.target_plan_id,
          billing_cycle: billingCycle,
          amount: newRequest.amount,
          currency: newRequest.currency,
          payment_method: newRequest.payment_method,
          transaction_reference: newRequest.transaction_reference,
          payment_date: newRequest.payment_date,
          payment_proof_url: newRequest.payment_proof_url,
          status: "pending",
        })
        .select()
        .single();

      if (error && (error.code === "42703" || error.code === "PGRST204")) {
        const retry = await supabase
          .from("subscription_upgrade_requests")
          .insert({
            request_number: newRequest.request_number,
            store_id: newRequest.store_id,
            store_name: newRequest.store_name,
            seller_id: newRequest.seller_id,
            seller_name: newRequest.seller_name,
            seller_email: newRequest.seller_email,
            current_plan_id: newRequest.current_plan_id,
            target_plan_id: newRequest.target_plan_id,
            amount: newRequest.amount,
            currency: newRequest.currency,
            payment_method: newRequest.payment_method,
            transaction_reference: newRequest.transaction_reference,
            payment_date: newRequest.payment_date,
            payment_proof_url: newRequest.payment_proof_url,
            status: "pending",
          })
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        return { data: null, error: error.message };
      }

      if (data) {
        newRequest.id = data.id;
      }
    } catch (insertErr: any) {
      return {
        data: null,
        error: insertErr?.message || "Database connection error while saving upgrade request.",
      };
    }
  }

  // Save to local persistent storage
  const all = getLocalData<SubscriptionUpgradeRequest[]>(STORAGE_UPGRADE_REQUESTS, []);
  all.unshift(newRequest);
  setLocalData(STORAGE_UPGRADE_REQUESTS, all);

  return { data: newRequest, error: null };
}

export async function getStoreUpgradeRequests(
  storeId: string
): Promise<SubscriptionUpgradeRequest[]> {
  const localAll = getLocalData<SubscriptionUpgradeRequest[]>(STORAGE_UPGRADE_REQUESTS, []);
  const localMatching = localAll.filter((r) => r.store_id === storeId);

  if (isSupabaseConfigured() && isUuid(storeId)) {
    try {
      const supabase = await getSupabaseClient();
      const { data, error } = await supabase
        .from("subscription_upgrade_requests")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });

      if (!error && data && data.length > 0) {
        const map = new Map<string, SubscriptionUpgradeRequest>();
        for (const r of localMatching) {
          map.set(r.request_number || r.id, r);
        }
        for (const r of data as SubscriptionUpgradeRequest[]) {
          const key = r.request_number || r.id;
          const existing = map.get(key);
          if (!existing || new Date(r.updated_at || r.created_at) >= new Date(existing.updated_at || existing.created_at)) {
            map.set(key, r);
          }
        }
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
    } catch (err) {
      console.warn("Supabase fetch upgrade requests fallback:", err);
    }
  }

  return localMatching;
}

export async function getAllUpgradeRequests(
  filterStatus?: string
): Promise<SubscriptionUpgradeRequest[]> {
  const localAll = getLocalData<SubscriptionUpgradeRequest[]>(STORAGE_UPGRADE_REQUESTS, []);

  let merged = [...localAll];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await getSupabaseClient();
      let query = supabase
        .from("subscription_upgrade_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (filterStatus && filterStatus !== "all") {
        query = query.eq("status", filterStatus);
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        const map = new Map<string, SubscriptionUpgradeRequest>();
        for (const r of localAll) {
          map.set(r.request_number || r.id, r);
        }
        for (const r of data as SubscriptionUpgradeRequest[]) {
          const key = r.request_number || r.id;
          const existing = map.get(key);
          if (!existing || new Date(r.updated_at || r.created_at) >= new Date(existing.updated_at || existing.created_at)) {
            map.set(key, r);
          }
        }
        merged = Array.from(map.values());
      }
    } catch (err) {
      console.warn("Supabase fetch all upgrade requests fallback:", err);
    }
  }

  if (filterStatus && filterStatus !== "all") {
    merged = merged.filter((r) => r.status === filterStatus);
  }

  return merged.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function reviewUpgradeRequest(
  requestId: string,
  action: "approve" | "reject",
  adminEmail: string,
  rejectionReason?: string
): Promise<{ success: boolean; request: SubscriptionUpgradeRequest | null; error: string | null }> {
  const now = new Date();

  const all = await getAllUpgradeRequests("all");
  const targetReq =
    all.find((r) => r.id === requestId || r.request_number === requestId) || null;

  if (!targetReq) {
    return { success: false, request: null, error: "Upgrade request not found." };
  }

  if (targetReq.status !== "pending") {
    return {
      success: false,
      request: targetReq,
      error: `This request has already been ${targetReq.status}.`,
    };
  }

  if (action === "approve") {
    const targetPlan = getPlanConfig(targetReq.target_plan_id);
    const inferredCycle =
      targetReq.billing_cycle ||
      (targetReq.amount >= targetPlan.priceYearly ? "yearly" : "monthly");
    const verifiedAmount =
      Number(targetReq.amount) > 0
        ? Number(targetReq.amount)
        : inferredCycle === "yearly"
        ? targetPlan.priceYearly
        : targetPlan.priceMonthly;

    const { data: updatedSub, error: subErr } = await changeStorePlan(
      targetReq.store_id,
      targetReq.seller_id,
      targetReq.target_plan_id,
      {
        billingCycle: inferredCycle,
        customAmount: verifiedAmount,
        skipInvoice: true,
      }
    );

    if (subErr) {
      return { success: false, request: null, error: subErr };
    }

    const updatedRequest: SubscriptionUpgradeRequest = {
      ...targetReq,
      status: "approved",
      reviewed_by: adminEmail,
      reviewed_at: now.toISOString(),
      activated_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    const allLocal = getLocalData<SubscriptionUpgradeRequest[]>(STORAGE_UPGRADE_REQUESTS, []);
    const idx = allLocal.findIndex(
      (r) => r.id === targetReq.id || r.request_number === targetReq.request_number
    );
    if (idx !== -1) {
      allLocal[idx] = updatedRequest;
    } else {
      allLocal.unshift(updatedRequest);
    }
    setLocalData(STORAGE_UPGRADE_REQUESTS, allLocal);

    // Record a single verified invoice using the exact verified payment amount
    const invoiceNumber = `INV-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const invoices = getLocalData<BillingInvoice[]>(STORAGE_INVOICES, []);
    invoices.unshift({
      id: "inv-" + Date.now(),
      subscription_id: updatedSub?.id,
      store_id: targetReq.store_id,
      invoice_number: invoiceNumber,
      plan_id: targetReq.target_plan_id,
      amount: verifiedAmount,
      currency: "INR",
      status: "paid",
      payment_method: `${targetReq.payment_method} (Verified UTR: ${targetReq.transaction_reference})`,
      created_at: now.toISOString(),
    });
    setLocalData(STORAGE_INVOICES, invoices);

    if (isSupabaseConfigured() && isUuid(targetReq.id)) {
      const supabase = await getSupabaseClient();
      const { error: reqUpdateErr } = await supabase
        .from("subscription_upgrade_requests")
        .update({
          status: "approved",
          reviewed_by: adminEmail,
          reviewed_at: now.toISOString(),
          activated_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq("id", targetReq.id);

      if (reqUpdateErr) {
        return { success: false, request: null, error: reqUpdateErr.message };
      }

      await supabase.from("billing_invoices").insert({
        subscription_id: updatedSub?.id,
        store_id: targetReq.store_id,
        seller_id: targetReq.seller_id,
        invoice_number: invoiceNumber,
        plan_id: targetReq.target_plan_id,
        amount: verifiedAmount,
        currency: "INR",
        status: "paid",
        payment_method: `${targetReq.payment_method} (Verified UTR: ${targetReq.transaction_reference})`,
      });
    }

    try {
      await notifyUpgradeReviewed({
        sellerId: targetReq.seller_id,
        sellerName: targetReq.seller_name,
        sellerEmail: targetReq.seller_email || "",
        storeName: targetReq.store_name || "SellNest Store",
        planName: targetPlan.name,
        action: "approved",
        invoiceNumber,
        amount: verifiedAmount,
      });
    } catch (e) {
      console.warn("Notification dispatch warning:", e);
    }

    return { success: true, request: updatedRequest, error: null };
  } else {
    const reason =
      (rejectionReason || "").trim() ||
      "Payment could not be matched against bank records. Please check the UTR reference number or contact support.";

    const updatedRequest: SubscriptionUpgradeRequest = {
      ...targetReq,
      status: "rejected",
      rejection_reason: reason,
      reviewed_by: adminEmail,
      reviewed_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    const allLocal = getLocalData<SubscriptionUpgradeRequest[]>(STORAGE_UPGRADE_REQUESTS, []);
    const idx = allLocal.findIndex(
      (r) => r.id === targetReq.id || r.request_number === targetReq.request_number
    );
    if (idx !== -1) {
      allLocal[idx] = updatedRequest;
    } else {
      allLocal.unshift(updatedRequest);
    }
    setLocalData(STORAGE_UPGRADE_REQUESTS, allLocal);

    if (isSupabaseConfigured() && isUuid(targetReq.id)) {
      const supabase = await getSupabaseClient();
      const { error: rejectErr } = await supabase
        .from("subscription_upgrade_requests")
        .update({
          status: "rejected",
          rejection_reason: reason,
          reviewed_by: adminEmail,
          reviewed_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq("id", targetReq.id);

      if (rejectErr) {
        return { success: false, request: null, error: rejectErr.message };
      }
    }

    try {
      await notifyUpgradeReviewed({
        sellerId: targetReq.seller_id,
        sellerName: targetReq.seller_name,
        sellerEmail: targetReq.seller_email || "",
        storeName: targetReq.store_name || "SellNest Store",
        planName: getPlanConfig(targetReq.target_plan_id).name,
        action: "rejected",
        rejectionReason: reason,
      });
    } catch (e) {
      console.warn("Notification dispatch warning:", e);
    }

    return { success: true, request: updatedRequest, error: null };
  }
}

export async function updateProduct(
  productId: string,
  productData: Partial<Product>
): Promise<{ data: Product | null; error: string | null }> {
  if (!isSupabaseConfigured() || !isUuid(productId)) {
    const products = getLocalData<Product[]>(STORAGE_PRODUCTS, []);
    const idx = products.findIndex((p) => p.id === productId);
    if (idx === -1) return { data: null, error: "Product not found" };

    products[idx] = {
      ...products[idx],
      ...productData,
      updated_at: new Date().toISOString(),
    };
    setLocalData(STORAGE_PRODUCTS, products);
    return { data: products[idx], error: null };
  }

  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("products")
    .update({
      ...productData,
      updated_at: new Date().toISOString(),
    })
    .eq("id", productId)
    .select()
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as Product, error: null };
}

export async function deleteProduct(productId: string): Promise<{ success: boolean; error: string | null }> {
  if (!isSupabaseConfigured() || !isUuid(productId)) {
    const products = getLocalData<Product[]>(STORAGE_PRODUCTS, []);
    const filtered = products.filter((p) => p.id !== productId);
    setLocalData(STORAGE_PRODUCTS, filtered);
    return { success: true, error: null };
  }

  const supabase = await getSupabaseClient();
  const { error } = await supabase.from("products").delete().eq("id", productId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, error: null };
}

// ==============================================================================
// 3. ORDER CRUD OPERATIONS
// ==============================================================================

export async function getStoreOrders(storeId: string, statusFilter?: string): Promise<Order[]> {
  if (!isSupabaseConfigured() || !isUuid(storeId)) {
    let orders = getLocalData<Order[]>(STORAGE_ORDERS, []);
    if (statusFilter && statusFilter !== "all") {
      orders = orders.filter((o) => o.status === statusFilter);
    }
    return orders;
  }

  const supabase = await getSupabaseClient();
  let query = supabase
    .from("orders")
    .select(`
      *,
      items:order_items(*)
    `)
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (statusFilter && statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error fetching orders:", error);
    return [];
  }

  return (data || []) as Order[];
}

export async function updateOrderStatus(
  orderId: string,
  status: Order["status"]
): Promise<{ success: boolean; error: string | null }> {
  let targetOrder: Order | null = null;

  if (!isSupabaseConfigured() || !isUuid(orderId)) {
    const orders = getLocalData<Order[]>(STORAGE_ORDERS, []);
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      const oldStatus = orders[idx].status;
      orders[idx].status = status;
      orders[idx].updated_at = new Date().toISOString();
      setLocalData(STORAGE_ORDERS, orders);
      targetOrder = orders[idx];

      try {
        await notifyOrderStatusChanged({
          sellerId: targetOrder.store_id || "seller-1",
          storeName: "SellNest Store",
          orderCode: targetOrder.order_code || targetOrder.order_number?.toString() || orderId,
          customerName: targetOrder.customer_name,
          customerEmail: targetOrder.customer_email,
          oldStatus,
          newStatus: status,
          totalAmount: targetOrder.total_amount,
        });
      } catch (e) {
        console.warn("Status change notification error:", e);
      }

      return { success: true, error: null };
    }
    return { success: false, error: "Order not found" };
  }

  const supabase = await getSupabaseClient();
  const { data: currentOrder } = await supabase
    .from("orders")
    .select("*, store:stores(name, seller_id)")
    .eq("id", orderId)
    .maybeSingle();

  const { error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", orderId);

  if (error) {
    return { success: false, error: error.message };
  }

  if (currentOrder) {
    try {
      await notifyOrderStatusChanged({
        sellerId: currentOrder.store?.seller_id || currentOrder.store_id,
        storeName: currentOrder.store?.name || "SellNest Store",
        orderCode: currentOrder.order_code || currentOrder.order_number?.toString() || orderId,
        customerName: currentOrder.customer_name,
        customerEmail: currentOrder.customer_email,
        oldStatus: currentOrder.status,
        newStatus: status,
        totalAmount: currentOrder.total_amount,
      });
    } catch (e) {
      console.warn("Status change notification error:", e);
    }
  }

  return { success: true, error: null };
}

export async function createOrder(
  storeId: string,
  orderData: {
    order_code?: string;
    customer_name: string;
    customer_phone?: string;
    customer_email?: string;
    delivery_address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    delivery_date?: string;
    delivery_slot?: string;
    custom_message?: string;
    dietary_preference?: string;
    discount_amount?: number;
    promo_code?: string;
    subtotal_amount?: number;
    delivery_fee?: number;
    total_amount: number;
    status?: Order["status"];
    notes?: string;
  },
  items: Array<{
    product_id?: string;
    product_name: string;
    quantity: number;
    unit_price: number;
  }>
): Promise<{ data: Order | null; error: string | null }> {
  const generatedCode =
    orderData.order_code || `SN-${Math.floor(100000 + Math.random() * 900000)}`;

  if (!isSupabaseConfigured() || !isUuid(storeId)) {
    const orders = getLocalData<Order[]>(STORAGE_ORDERS, []);
    const nowTs = Date.now();
    const orderId = "ord-" + nowTs;
    const nowIso = new Date(nowTs).toISOString();
    const newOrder: Order = {
      id: orderId,
      store_id: storeId,
      order_number: orders.length + 101,
      order_code: generatedCode,
      customer_name: orderData.customer_name,
      customer_phone: orderData.customer_phone,
      customer_email: orderData.customer_email,
      delivery_address: orderData.delivery_address,
      city: orderData.city,
      state: orderData.state,
      pincode: orderData.pincode,
      delivery_date: orderData.delivery_date,
      delivery_slot: orderData.delivery_slot,
      custom_message: orderData.custom_message,
      dietary_preference: orderData.dietary_preference,
      discount_amount: orderData.discount_amount,
      promo_code: orderData.promo_code,
      subtotal_amount: orderData.subtotal_amount ?? orderData.total_amount,
      delivery_fee: orderData.delivery_fee ?? 0,
      total_amount: orderData.total_amount,
      status: orderData.status || "pending",
      notes: orderData.notes,
      created_at: nowIso,
      updated_at: nowIso,
      items: items.map((it, idx) => ({
        id: `item-${nowTs}-${idx}`,
        order_id: orderId,
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        total_price: it.quantity * it.unit_price,
        created_at: nowIso,
      })),
    };
    orders.unshift(newOrder);
    setLocalData(STORAGE_ORDERS, orders);

    // Reduce stock in local products (leave 0-stock Made to Order items at 0)
    const prods = getLocalData<Product[]>(STORAGE_PRODUCTS, []);
    items.forEach((it) => {
      if (it.product_id) {
        const pIdx = prods.findIndex((p) => p.id === it.product_id);
        if (pIdx > -1 && prods[pIdx].stock_quantity > 0) {
          prods[pIdx].stock_quantity = Math.max(0, prods[pIdx].stock_quantity - it.quantity);
        }
      }
    });
    setLocalData(STORAGE_PRODUCTS, prods);

    updateLocalCustomer(storeId, orderData);

    return { data: newOrder, error: null };
  }

  const supabase = await getSupabaseClient();

  const coreOrderInsert = {
    store_id: storeId,
    order_code: generatedCode,
    customer_name: orderData.customer_name,
    customer_phone: orderData.customer_phone,
    customer_email: orderData.customer_email,
    delivery_address: orderData.delivery_address,
    city: orderData.city,
    state: orderData.state,
    pincode: orderData.pincode,
    subtotal_amount: orderData.subtotal_amount ?? orderData.total_amount,
    delivery_fee: orderData.delivery_fee ?? 0,
    total_amount: orderData.total_amount,
    status: orderData.status || "pending",
    notes: orderData.notes,
  };

  let { data: order, error: orderErr } = await supabase
    .from("orders")
    .insert({
      ...coreOrderInsert,
      delivery_date: orderData.delivery_date,
      delivery_slot: orderData.delivery_slot,
      custom_message: orderData.custom_message,
      dietary_preference: orderData.dietary_preference,
      discount_amount: orderData.discount_amount,
      promo_code: orderData.promo_code,
    })
    .select()
    .single();

  if (orderErr && (orderErr.code === "42703" || orderErr.code === "PGRST204")) {
    const retry = await supabase
      .from("orders")
      .insert(coreOrderInsert)
      .select()
      .single();
    order = retry.data;
    orderErr = retry.error;
  }

  if (orderErr || !order) {
    return { data: null, error: orderErr?.message || "Failed to create order" };
  }

  if (items && items.length > 0) {
    const itemRecords = items.map((it) => ({
      order_id: order.id,
      product_id: it.product_id,
      product_name: it.product_name,
      quantity: it.quantity,
      unit_price: it.unit_price,
      total_price: it.quantity * it.unit_price,
    }));

    await supabase.from("order_items").insert(itemRecords);

    for (const it of items) {
      if (it.product_id) {
        try {
          const { data: currentP } = await supabase
            .from("products")
            .select("stock_quantity")
            .eq("id", it.product_id)
            .single();

          if (currentP && currentP.stock_quantity > 0) {
            const nextStock = Math.max(0, currentP.stock_quantity - it.quantity);
            await supabase
              .from("products")
              .update({ stock_quantity: nextStock })
              .eq("id", it.product_id);
          }
        } catch (e) {
          console.warn("Stock decrement warning:", e);
        }
      }
    }
  }

  if (orderData.customer_name) {
    try {
      const cleanPhoneLast10 = (orderData.customer_phone || "").replace(/[^0-9]/g, "").slice(-10);
      const { data: candidates } = await supabase
        .from("customers")
        .select("*")
        .eq("store_id", storeId);

      const existingCust = (candidates || []).find((c: any) => {
        const cDigits = (c.phone || "").replace(/[^0-9]/g, "");
        if (cleanPhoneLast10 && cDigits.endsWith(cleanPhoneLast10)) return true;
        if (orderData.customer_email && c.email && c.email.toLowerCase().trim() === orderData.customer_email.toLowerCase().trim()) {
          return true;
        }
        return c.name?.toLowerCase().trim() === orderData.customer_name.toLowerCase().trim();
      });

      if (existingCust) {
        await supabase
          .from("customers")
          .update({
            total_orders: existingCust.total_orders + 1,
            total_spent: Number(existingCust.total_spent) + Number(orderData.total_amount),
            last_order_at: new Date().toISOString(),
            phone: orderData.customer_phone || existingCust.phone,
            address: orderData.delivery_address || existingCust.address,
          })
          .eq("id", existingCust.id);
      } else {
        await supabase.from("customers").insert({
          store_id: storeId,
          name: orderData.customer_name,
          phone: orderData.customer_phone,
          email: orderData.customer_email,
          address: orderData.delivery_address,
          total_orders: 1,
          total_spent: orderData.total_amount,
          last_order_at: new Date().toISOString(),
        });
      }
    } catch (e) {
      console.warn("Customer sync non-critical warning:", e);
    }
  }

  return { data: { ...order, order_code: generatedCode } as Order, error: null };
}

export async function getOrderById(orderId: string, storeId?: string): Promise<Order | null> {
  const cleanOrderId = orderId.trim();
  if (!cleanOrderId) return null;

  if (!isSupabaseConfigured() || (storeId && !isUuid(storeId))) {
    const orders = getLocalData<Order[]>(STORAGE_ORDERS, []);
    return (
      orders.find(
        (o) =>
          (!storeId || o.store_id === storeId) &&
          (o.id === cleanOrderId ||
            o.order_code?.toUpperCase() === cleanOrderId.toUpperCase() ||
            o.order_number?.toString() === cleanOrderId)
      ) || null
    );
  }

  const supabase = await getSupabaseClient();
  let query = supabase
    .from("orders")
    .select(`
      *,
      items:order_items(*)
    `);

  if (storeId && isUuid(storeId)) {
    query = query.eq("store_id", storeId);
  }

  if (isUuid(cleanOrderId)) {
    query = query.eq("id", cleanOrderId);
  } else {
    query = query.ilike("order_code", escapeSqlLike(cleanOrderId));
  }

  const { data, error } = await query.maybeSingle();

  if (error || !data) {
    const orders = getLocalData<Order[]>(STORAGE_ORDERS, []);
    return (
      orders.find(
        (o) =>
          (!storeId || o.store_id === storeId) &&
          (o.id === cleanOrderId ||
            o.order_code?.toUpperCase() === cleanOrderId.toUpperCase() ||
            o.order_number?.toString() === cleanOrderId)
      ) || null
    );
  }
  return data as Order;
}

export async function trackCustomerOrder(
  orderCodeOrNumber: string,
  phone: string,
  storeSlug?: string
): Promise<{ order: Order | null; store: Store | null; error: string | null }> {
  const cleanPhone = phone.replace(/[^0-9]/g, "").slice(-10);
  const cleanCode = orderCodeOrNumber.trim().toUpperCase();
  const cleanSlug = storeSlug?.toLowerCase().trim();

  if (!cleanCode) {
    return { order: null, store: null, error: "Please provide an order number." };
  }
  if (!cleanPhone || cleanPhone.length < 10) {
    return { order: null, store: null, error: "Please enter the 10-digit mobile number used during checkout." };
  }

  const matchLocalOrders = () => {
    const orders = getLocalData<Order[]>(STORAGE_ORDERS, []);
    const localStore = getLocalData<Store | null>(STORAGE_STORE, null);
    if (cleanSlug && localStore && localStore.slug.toLowerCase() !== cleanSlug) {
      return null;
    }

    const found = orders.find((o) => {
      const matchCode =
        o.order_code?.toUpperCase() === cleanCode ||
        o.order_number?.toString() === cleanCode ||
        o.id === orderCodeOrNumber;
      const orderPhone = (o.customer_phone || "").replace(/[^0-9]/g, "");
      const matchPhone = orderPhone.endsWith(cleanPhone) || orderPhone.includes(cleanPhone);
      return matchCode && matchPhone;
    });

    return found ? { order: found, store: localStore } : null;
  };

  if (!isSupabaseConfigured()) {
    const localMatch = matchLocalOrders();
    if (!localMatch) {
      return {
        order: null,
        store: null,
        error: "No order matched that order number and phone combination. Please check your details.",
      };
    }
    return { order: localMatch.order, store: localMatch.store, error: null };
  }

  const supabase = await getSupabaseClient();
  let scopedStoreId: string | undefined;
  if (cleanSlug) {
    const { data: slugStore } = await supabase
      .from("stores")
      .select("id")
      .ilike("slug", escapeSqlLike(cleanSlug))
      .maybeSingle();
    if (slugStore?.id) {
      scopedStoreId = slugStore.id;
    }
  }

  let query = supabase
    .from("orders")
    .select(`
      *,
      items:order_items(*)
    `)
    .ilike("customer_phone", `%${escapeSqlLike(cleanPhone.slice(-4))}%`);

  if (scopedStoreId) {
    query = query.eq("store_id", scopedStoreId);
  }

  if (isUuid(orderCodeOrNumber.trim())) {
    query = query.eq("id", orderCodeOrNumber.trim());
  } else if (/^\d+$/.test(cleanCode)) {
    query = query.eq("order_number", Number(cleanCode));
  } else {
    query = query.ilike("order_code", escapeSqlLike(cleanCode));
  }

  const { data: candidates, error } = await query;

  const matchedRow = !error && Array.isArray(candidates)
    ? candidates.find((row: any) => {
        const digits = (row.customer_phone || "").replace(/[^0-9]/g, "");
        return digits.endsWith(cleanPhone);
      })
    : null;

  if (!matchedRow) {
    const localMatch = matchLocalOrders();
    if (localMatch) {
      return { order: localMatch.order, store: localMatch.store, error: null };
    }

    return {
      order: null,
      store: null,
      error: "No matching order found for this order number and mobile combination.",
    };
  }

  const { data: storeData } = await supabase
    .from("stores")
    .select("*")
    .eq("id", matchedRow.store_id)
    .maybeSingle();

  return { order: matchedRow as Order, store: (storeData || null) as Store | null, error: null };
}

function updateLocalCustomer(storeId: string, orderData: any) {
  const customers = getLocalData<Customer[]>(STORAGE_CUSTOMERS, []);
  const phoneLast10 = (orderData.customer_phone || "").replace(/[^0-9]/g, "").slice(-10);
  const idx = customers.findIndex((c) => {
    const cDigits = (c.phone || "").replace(/[^0-9]/g, "");
    if (phoneLast10 && cDigits.endsWith(phoneLast10)) return true;
    if (orderData.customer_email && c.email && c.email.toLowerCase().trim() === orderData.customer_email.toLowerCase().trim()) {
      return true;
    }
    return c.name.toLowerCase().trim() === (orderData.customer_name || "").toLowerCase().trim();
  });

  if (idx !== -1) {
    customers[idx].total_orders += 1;
    customers[idx].total_spent += Number(orderData.total_amount);
    customers[idx].last_order_at = new Date().toISOString();
    if (orderData.customer_phone) customers[idx].phone = orderData.customer_phone;
    if (orderData.delivery_address) customers[idx].address = orderData.delivery_address;
  } else {
    customers.push({
      id: "cust-" + Date.now(),
      store_id: storeId,
      name: orderData.customer_name,
      phone: orderData.customer_phone,
      email: orderData.customer_email,
      address: orderData.delivery_address,
      total_orders: 1,
      total_spent: Number(orderData.total_amount),
      last_order_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }
  setLocalData(STORAGE_CUSTOMERS, customers);
}

// ==============================================================================
// 4. CUSTOMERS & ANALYTICS
// ==============================================================================

export async function getStoreCustomers(storeId: string): Promise<Customer[]> {
  if (!isSupabaseConfigured() || !isUuid(storeId)) {
    return getLocalData<Customer[]>(STORAGE_CUSTOMERS, []);
  }

  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("store_id", storeId)
    .order("total_spent", { ascending: false });

  if (error) {
    console.error("Error fetching customers:", error);
    return [];
  }

  return (data || []) as Customer[];
}

function toLocalDateKey(d: Date): string {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const dy = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${dy}`;
}

export async function getDashboardStats(
  storeId: string,
  range: "7d" | "30d" | "all" = "7d"
): Promise<{
  stats: DashboardStats;
  recentOrders: Order[];
  topProducts: Array<{ name: string; salesCount: number; revenue: number; image?: string }>;
  revenueChartData: Array<{ label: string; revenue: number; orders: number }>;
  customerRetention: {
    repeatRate: number;
    avgLtv: number;
    avgFrequencyDays: number | null;
  };
}> {
  const [orders, products, customers] = await Promise.all([
    getStoreOrders(storeId),
    getStoreProducts(storeId),
    getStoreCustomers(storeId),
  ]);

  const now = new Date();
  const rangeStartMs =
    range === "7d"
      ? now.getTime() - 7 * 24 * 60 * 60 * 1000
      : range === "30d"
      ? now.getTime() - 30 * 24 * 60 * 60 * 1000
      : 0;

  const nonCancelledAll = orders.filter((o) => o.status !== "cancelled");
  const scopedOrders = rangeStartMs
    ? nonCancelledAll.filter((o) => new Date(o.created_at).getTime() >= rangeStartMs)
    : nonCancelledAll;

  const totalRevenue = scopedOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);
  const totalOrders = scopedOrders.length;
  const totalProducts = products.length;
  const totalCustomers = customers.length;
  const pendingOrdersCount = orders.filter((o) => o.status === "pending").length;

  // Real period-over-period growth deltas when using 7d/30d
  let revenueChangePercent = 0;
  let ordersChangePercent = 0;
  if (range !== "all") {
    const windowMs = range === "7d" ? 7 * 86400_000 : 30 * 86400_000;
    const prevStartMs = now.getTime() - 2 * windowMs;
    const prevOrders = nonCancelledAll.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t >= prevStartMs && t < rangeStartMs;
    });
    const prevRev = prevOrders.reduce((s, o) => s + Number(o.total_amount), 0);
    if (prevRev > 0) {
      revenueChangePercent = Math.round(((totalRevenue - prevRev) / prevRev) * 1000) / 10;
    } else if (totalRevenue > 0) {
      revenueChangePercent = 100;
    }
    if (prevOrders.length > 0) {
      ordersChangePercent = Math.round(((totalOrders - prevOrders.length) / prevOrders.length) * 1000) / 10;
    } else if (totalOrders > 0) {
      ordersChangePercent = 100;
    }
  }

  // Top products calculated from non-cancelled orders only
  const productSalesMap = new Map<string, { name: string; salesCount: number; revenue: number; image?: string }>();
  scopedOrders.forEach((ord) => {
    if (ord.items) {
      ord.items.forEach((it) => {
        const existing = productSalesMap.get(it.product_name) || {
          name: it.product_name,
          salesCount: 0,
          revenue: 0,
        };
        existing.salesCount += it.quantity;
        existing.revenue += Number(it.total_price);
        productSalesMap.set(it.product_name, existing);
      });
    }
  });

  products.forEach((p) => {
    if (productSalesMap.has(p.name)) {
      productSalesMap.get(p.name)!.image = p.image_url;
    }
  });

  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Chart buckets in local time
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const chartDays = range === "7d" ? 7 : range === "30d" ? 30 : 14;
  const revenueChartData: Array<{ label: string; revenue: number; orders: number }> = [];

  for (let i = chartDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const label =
      chartDays <= 7
        ? days[d.getDay()]
        : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const dateKey = toLocalDateKey(d);

    const dayOrders = nonCancelledAll.filter((o) => {
      const oKey = toLocalDateKey(new Date(o.created_at));
      return oKey === dateKey;
    });
    const dayRev = dayOrders.reduce((acc, o) => acc + Number(o.total_amount), 0);

    revenueChartData.push({
      label,
      revenue: dayRev,
      orders: dayOrders.length,
    });
  }

  // Real customer retention metrics
  const repeatCustomers = customers.filter((c) => c.total_orders > 1).length;
  const repeatRate =
    customers.length > 0 ? Math.round((repeatCustomers / customers.length) * 1000) / 10 : 0;
  const totalCustomerSpend = customers.reduce((s, c) => s + Number(c.total_spent || 0), 0);
  const avgLtv = customers.length > 0 ? Math.round(totalCustomerSpend / customers.length) : 0;

  let avgFrequencyDays: number | null = null;
  const ordersByPhoneOrName = new Map<string, number[]>();
  nonCancelledAll.forEach((o) => {
    const key =
      (o.customer_phone || "").replace(/[^0-9]/g, "").slice(-10) ||
      o.customer_name.toLowerCase().trim();
    if (!key) return;
    const list = ordersByPhoneOrName.get(key) || [];
    list.push(new Date(o.created_at).getTime());
    ordersByPhoneOrName.set(key, list);
  });
  const gaps: number[] = [];
  ordersByPhoneOrName.forEach((timestamps) => {
    if (timestamps.length > 1) {
      timestamps.sort((a, b) => a - b);
      for (let i = 1; i < timestamps.length; i++) {
        gaps.push((timestamps[i] - timestamps[i - 1]) / 86400_000);
      }
    }
  });
  if (gaps.length > 0) {
    avgFrequencyDays = Math.round((gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10) / 10;
  }

  return {
    stats: {
      totalRevenue,
      totalOrders,
      totalProducts,
      totalCustomers,
      pendingOrdersCount,
      revenueChangePercent,
      ordersChangePercent,
    },
    recentOrders: orders.slice(0, 5),
    topProducts,
    revenueChartData,
    customerRetention: {
      repeatRate,
      avgLtv,
      avgFrequencyDays,
    },
  };
}

export async function populateSampleDataIfEmpty(storeId: string): Promise<boolean> {
  const products = await getStoreProducts(storeId);
  if (products.length > 0) return false;

  // Insert initial starter sample products for quick onboard delight
  const starterItems = [
    {
      name: "Wild Yeast Country Sourdough",
      description: "36-hour slow fermented wholewheat sourdough batard with a blistered crust and open crumb. Made with 100% stoneground flour, pure mineral water and sea salt.",
      price: 320,
      category: "Artisan Breads",
      stock_quantity: 12,
      is_active: true,
      is_eggless: true,
      image_url: "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?auto=format&fit=crop&w=800&q=80",
      images: [
        "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=800&q=80",
      ],
    },
    {
      name: "Pistachio & Rose Cruffin",
      description: "Laminated flaky viennoiserie pastry filled with roasted pistachio praline and rosewater curd, dusted with freeze-dried raspberry powder.",
      price: 240,
      category: "Viennoiserie",
      stock_quantity: 18,
      is_active: true,
      is_eggless: false,
      image_url: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
      images: [
        "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
      ],
    },
    {
      name: "Classic Burnt Basque Cheesecake (650g)",
      description: "Caramelized mahogany crust with an ultra-creamy, molten vanilla bean center. Handcrafted with Philadelphia cream cheese and Madagascar Bourbon vanilla.",
      price: 1250,
      category: "Celebration Cakes",
      stock_quantity: 6,
      is_active: true,
      is_eggless: false,
      image_url: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80",
      images: [
        "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80",
      ],
    },
    {
      name: "Brown Butter Pecan Blondies (4 pcs)",
      description: "Chewy, nutty brown-butter squares scented with cardamom and Maldon sea salt flakes. Perfectly dense and rich.",
      price: 380,
      category: "Cookies & Treats",
      stock_quantity: 14,
      is_active: true,
      is_eggless: true,
      image_url: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80",
      images: [
        "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80",
      ],
    },
  ];

  for (const item of starterItems) {
    await createProduct(storeId, item);
  }

  // Create two initial orders to populate dashboard
  await createOrder(
    storeId,
    {
      customer_name: "Aisha Menon",
      customer_phone: "+91 98450 12345",
      customer_email: "aisha@example.com",
      delivery_address: "102, Palm Grove, Indiranagar 12th Main, Bengaluru",
      total_amount: 800,
      status: "confirmed",
      notes: "Please pack sourdough sliced.",
    },
    [
      { product_name: "Pistachio & Rose Cruffin", quantity: 2, unit_price: 240 },
      { product_name: "Wild Yeast Country Sourdough", quantity: 1, unit_price: 320 },
    ]
  );

  await createOrder(
    storeId,
    {
      customer_name: "Vikram Rao",
      customer_phone: "+91 99160 88221",
      customer_email: "vikram@example.com",
      delivery_address: "54, Koramangala 4th Block, Bengaluru",
      total_amount: 1250,
      status: "pending",
      notes: "Birthday cake for Saturday morning.",
    },
    [{ product_name: "Classic Burnt Basque Cheesecake (650g)", quantity: 1, unit_price: 1250 }]
  );

  return true;
}

