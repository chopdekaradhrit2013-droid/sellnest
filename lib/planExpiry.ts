import { Store } from "./types";
import {
  PlanId,
  StoreSubscription,
  canUseComponent,
} from "./plans";
import { TRENDING_21ST_COMPONENTS } from "./trendingComponents21st";

export interface UsedPremiumComponentInfo {
  id: string;
  name: string;
  requiredPlan: PlanId;
  kind: "hero" | "section";
}

export interface StorePlanLockStatus {
  isLocked: boolean;
  isPlanExpired: boolean;
  effectivePlanId: PlanId;
  requiredPlanId: PlanId;
  premiumHero: UsedPremiumComponentInfo | null;
  premiumComponents: UsedPremiumComponentInfo[];
  allPremiumUsed: UsedPremiumComponentInfo[];
  totalPremiumCount: number;
  expiredAt: string | null;
}

const PLAN_RANK: Record<PlanId, number> = { free: 0, starter: 1, pro: 2 };

/**
 * Inspect a store's live configuration and list every Starter/Pro 21st.dev
 * component or hero currently installed.
 */
export function getStorePremiumComponentsUsed(store?: Partial<Store> | null): {
  premiumHero: UsedPremiumComponentInfo | null;
  premiumComponents: UsedPremiumComponentInfo[];
  allPremiumUsed: UsedPremiumComponentInfo[];
  totalPremiumCount: number;
  requiredPlanId: PlanId;
} {
  if (!store) {
    return {
      premiumHero: null,
      premiumComponents: [],
      allPremiumUsed: [],
      totalPremiumCount: 0,
      requiredPlanId: "free",
    };
  }

  let premiumHero: UsedPremiumComponentInfo | null = null;
  let highestPlan: PlanId = "free";

  const bumpRequiredPlan = (req: PlanId) => {
    if (PLAN_RANK[req] > PLAN_RANK[highestPlan]) {
      highestPlan = req;
    }
  };

  if (store.selected_hero && store.selected_hero !== "default") {
    const heroComp = TRENDING_21ST_COMPONENTS.find((c) => c.id === store.selected_hero);
    if (heroComp && heroComp.requiredPlan !== "free") {
      premiumHero = {
        id: heroComp.id,
        name: heroComp.name,
        requiredPlan: heroComp.requiredPlan,
        kind: "hero",
      };
      bumpRequiredPlan(heroComp.requiredPlan);
    }
  }

  const premiumComponents: UsedPremiumComponentInfo[] = [];
  const seen = new Set<string>();
  if (Array.isArray(store.installed_components)) {
    for (const id of store.installed_components) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const comp = TRENDING_21ST_COMPONENTS.find((c) => c.id === id);
      if (comp && comp.requiredPlan !== "free") {
        premiumComponents.push({
          id: comp.id,
          name: comp.name,
          requiredPlan: comp.requiredPlan,
          kind: "section",
        });
        bumpRequiredPlan(comp.requiredPlan);
      }
    }
  }

  const allPremiumUsed = [
    ...(premiumHero ? [premiumHero] : []),
    ...premiumComponents,
  ];

  return {
    premiumHero,
    premiumComponents,
    allPremiumUsed,
    totalPremiumCount: allPremiumUsed.length,
    requiredPlanId: highestPlan,
  };
}

/**
 * Determine whether a paid subscription has expired/ended.
 */
export function isSubscriptionExpired(
  subscription?: Partial<StoreSubscription> | null,
  store?: Partial<Store> | null
): boolean {
  const planId = (subscription?.plan_id || store?.plan_id || "free").toLowerCase() as PlanId;
  if (planId === "free") {
    return false;
  }

  if (subscription?.status === "past_due" || subscription?.status === "cancelled") {
    return true;
  }

  const expiresAt = subscription?.expires_at || store?.plan_expires_at;
  if (expiresAt) {
    const ts = new Date(expiresAt).getTime();
    if (Number.isFinite(ts) && ts <= Date.now()) {
      return true;
    }
  }

  return false;
}

/**
 * Compute whether the storefront must be blocked ("Temporarily Unavailable")
 * because its paid plan ended while premium components are still active.
 */
export function getStorePlanLockStatus(
  store?: Partial<Store> | null,
  subscription?: Partial<StoreSubscription> | null
): StorePlanLockStatus {
  const usage = getStorePremiumComponentsUsed(store);
  const rawPlanId = (subscription?.plan_id || store?.plan_id || "free").toLowerCase() as PlanId;
  const planExpired = isSubscriptionExpired(subscription, store);
  const effectivePlanId: PlanId = planExpired ? "free" : rawPlanId;
  const expiredAt = subscription?.expires_at || store?.plan_expires_at || null;

  const hasDisallowedComponents =
    (usage.premiumHero !== null && !canUseComponent(effectivePlanId, usage.premiumHero.requiredPlan)) ||
    usage.premiumComponents.some((c) => !canUseComponent(effectivePlanId, c.requiredPlan));

  const isLocked = usage.totalPremiumCount > 0 && hasDisallowedComponents;

  return {
    isLocked,
    isPlanExpired: planExpired,
    effectivePlanId,
    requiredPlanId: usage.requiredPlanId === "free" ? (rawPlanId !== "free" ? rawPlanId : "starter") : usage.requiredPlanId,
    premiumHero: usage.premiumHero,
    premiumComponents: usage.premiumComponents,
    allPremiumUsed: usage.allPremiumUsed,
    totalPremiumCount: usage.totalPremiumCount,
    expiredAt,
  };
}

/**
 * Strip all premium (Starter/Pro) components from a store payload, keeping only Free-tier items.
 */
export function buildFreeTierComponentSanitization(store: Partial<Store>): Partial<Store> {
  let nextHero = store.selected_hero || "default";
  if (nextHero !== "default") {
    const heroComp = TRENDING_21ST_COMPONENTS.find((c) => c.id === nextHero);
    if (!heroComp || !canUseComponent("free", heroComp.requiredPlan)) {
      nextHero = "default";
    }
  }

  const nextInstalled = Array.isArray(store.installed_components)
    ? store.installed_components.filter((id) => {
        const comp = TRENDING_21ST_COMPONENTS.find((c) => c.id === id);
        return comp ? canUseComponent("free", comp.requiredPlan) : false;
      })
    : [];

  let nextDraft = store.draft_settings;
  if (nextDraft && typeof nextDraft === "object") {
    const draftHero = nextDraft.selected_hero || "default";
    const heroAllowed =
      draftHero === "default" ||
      Boolean(
        TRENDING_21ST_COMPONENTS.find((c) => c.id === draftHero && canUseComponent("free", c.requiredPlan))
      );
    const draftInstalled = Array.isArray(nextDraft.installed_components)
      ? nextDraft.installed_components.filter((id) => {
          const comp = TRENDING_21ST_COMPONENTS.find((c) => c.id === id);
          return comp ? canUseComponent("free", comp.requiredPlan) : false;
        })
      : [];

    nextDraft = {
      ...nextDraft,
      selected_hero: heroAllowed ? draftHero : "default",
      installed_components: draftInstalled,
    };
  }

  return {
    selected_hero: nextHero,
    installed_components: nextInstalled,
    draft_settings: nextDraft ?? null,
    plan_id: "free",
    plan_expires_at: null,
  };
}

