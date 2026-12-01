"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { Store, UserProfile } from "./types";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSellerStore, getStoreSubscription } from "./dashboardService";
import { StoreSubscription, PlanConfig, getPlanConfig } from "@/lib/plans";
import { getStorePlanLockStatus, StorePlanLockStatus } from "@/lib/planExpiry";

export interface DashboardNotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type?: string;
  link?: string;
  created_at?: string;
}

interface DashboardContextType {
  store: Store | null;
  user: UserProfile | null;
  subscription: StoreSubscription | null;
  plan: PlanConfig;
  planLock: StorePlanLockStatus;
  loading: boolean;
  refreshStore: () => Promise<void>;
  refreshSubscription: () => Promise<void>;
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  notifications: DashboardNotificationItem[];
  unreadNotificationsCount: number;
  markNotificationsAsRead: () => Promise<void>;
  markSingleNotificationAsRead: (id: string) => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

function formatRelativeTime(dateString: string): string {
  try {
    const diff = Date.now() - new Date(dateString).getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateString).toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  } catch {
    return "Recently";
  }
}

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<Store | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [subscription, setSubscription] = useState<StoreSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifications, setNotifications] = useState<DashboardNotificationItem[]>([
    {
      id: "n-1",
      title: "Storefront Live",
      message: "Your SellNest store link is active and ready to receive customer orders.",
      time: "Just now",
      read: false,
      link: "/dashboard/store",
    },
    {
      id: "n-2",
      title: "Direct Customer Orders",
      message: "Connected to WhatsApp & database checkout. Orders appear here in real-time.",
      time: "2h ago",
      read: false,
      link: "/dashboard/orders",
    },
  ]);

  const fetchLiveNotifications = async () => {
    try {
      const res = await fetch("/api/notifications?recipientType=seller");
      if (res.ok) {
        const json = await res.json();
        if (json.notifications && Array.isArray(json.notifications)) {
          const mapped: DashboardNotificationItem[] = json.notifications.map((n: any) => ({
            id: n.id,
            title: n.title,
            message: n.message,
            time: formatRelativeTime(n.created_at),
            read: Boolean(n.is_read),
            type: n.type,
            link: n.link || "/dashboard/orders",
            created_at: n.created_at,
          }));
          setNotifications(mapped);
        }
      }
    } catch {}
  };

  useEffect(() => {
    fetchLiveNotifications();
    const interval = setInterval(fetchLiveNotifications, 12000);
    return () => clearInterval(interval);
  }, []);

  // Real-time order listener
  useEffect(() => {
    if (!store?.id) return;

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      const channel = supabase
        .channel(`store_orders_${store.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "orders",
            filter: `store_id=eq.${store.id}`,
          },
          (payload: any) => {
            const newOrder = payload.new as any;
            setNotifications((prev) => [
              {
                id: `n-order-${newOrder.id}-${Date.now()}`,
                title: "🎉 New Order Received!",
                message: `Order #${newOrder.order_code || newOrder.order_number} from ${
                  newOrder.customer_name
                } (₹${newOrder.total_amount}).`,
                time: "Just now",
                read: false,
                type: "order.new",
                link: "/dashboard/orders",
                created_at: new Date().toISOString(),
              },
              ...prev,
            ]);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } else {
      // Local storage listener for multi-tab testing
      const handleStorageChange = (e: StorageEvent) => {
        if (e.key === "sellnest_local_orders" && e.newValue) {
          try {
            const orders = JSON.parse(e.newValue);
            if (orders && orders.length > 0) {
              const latest = orders[0];
              setNotifications((prev) => [
                {
                  id: `n-local-${latest.id}-${Date.now()}`,
                  title: "🎉 New Customer Order!",
                  message: `Order #${latest.order_code || latest.order_number} from ${
                    latest.customer_name
                  } (₹${latest.total_amount}).`,
                  time: "Just now",
                  read: false,
                  type: "order.new",
                  link: "/dashboard/orders",
                  created_at: new Date().toISOString(),
                },
                ...prev,
              ]);
            }
          } catch {}
        }
      };

      window.addEventListener("storage", handleStorageChange);
      return () => {
        window.removeEventListener("storage", handleStorageChange);
      };
    }
  }, [store?.id]);

  const fetchStoreAndUser = async () => {
    try {
      if (!isSupabaseConfigured()) {
        const dummyUser: UserProfile = {
          id: "seller-1",
          full_name: "Artisan Seller",
          username: "thebutterroom",
          email: "maker@thebutterroom.in",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setUser(dummyUser);
        const s = await getSellerStore(dummyUser.id, dummyUser);
        setStore(s);
        setLoading(false);
        return;
      }

      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        setLoading(false);
        return;
      }

      // Fetch profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", authUser.id)
        .maybeSingle();

      const fallbackUsername =
        (authUser.user_metadata?.username ||
          (authUser.email || "").split("@")[0] ||
          `user_${authUser.id.slice(0, 8)}`)
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "")
          .slice(0, 30) || `user_${authUser.id.slice(0, 8)}`;

      if (!profile && authUser.email) {
        try {
          await supabase.from("profiles").upsert(
            {
              id: authUser.id,
              full_name: authUser.user_metadata?.full_name || fallbackUsername,
              username: fallbackUsername.length >= 3 ? fallbackUsername : `user_${authUser.id.slice(0, 8)}`,
              email: authUser.email,
              avatar_url: authUser.user_metadata?.avatar_url || null,
            },
            { onConflict: "id" }
          );
        } catch {
          // Non-blocking fallback
        }
      }

      const profileObj: UserProfile = {
        id: authUser.id,
        full_name: profile?.full_name || authUser.user_metadata?.full_name || "Artisan Seller",
        username: profile?.username || fallbackUsername,
        email: authUser.email || "",
        avatar_url: profile?.avatar_url,
        created_at: authUser.created_at,
        updated_at: profile?.updated_at || authUser.created_at,
      };

      setUser(profileObj);

      // Fetch store
      const userStore = await getSellerStore(authUser.id, profileObj);
      setStore(userStore);

      // Fetch subscription
      if (userStore?.id) {
        try {
          const res = await fetch(`/api/subscriptions/current?storeId=${encodeURIComponent(userStore.id)}`);
          if (res.ok) {
            const data = await res.json();
            if (data.subscription) {
              setSubscription(data.subscription);
            } else {
              const sub = await getStoreSubscription(userStore.id, authUser.id);
              setSubscription(sub);
            }
          } else {
            const sub = await getStoreSubscription(userStore.id, authUser.id);
            setSubscription(sub);
          }
        } catch {
          const sub = await getStoreSubscription(userStore.id, authUser.id);
          setSubscription(sub);
        }
      }
    } catch (err) {
      console.error("Dashboard context load error:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscriptionOnly = async () => {
    if (store?.id) {
      try {
        const res = await fetch(`/api/subscriptions/current?storeId=${encodeURIComponent(store.id)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.subscription) {
            setSubscription(data.subscription);
            return;
          }
        }
      } catch {}
      const sub = await getStoreSubscription(store.id, user?.id || "seller-1");
      setSubscription(sub);
    }
  };

  useEffect(() => {
    fetchStoreAndUser();
  }, []);

  // Also fetch subscription if store loads in local fallback
  useEffect(() => {
    if (store?.id && !subscription) {
      fetchSubscriptionOnly();
    }
  }, [store?.id]);

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => !prev);
  };

  const markNotificationsAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read", recipientType: "seller" }),
      });
    } catch {}
  };

  const markSingleNotificationAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_read", notificationId: id }),
      });
    } catch {}
  };

  const activePlanConfig = getPlanConfig(subscription?.plan_id || store?.plan_id || "free");
  const planLock = getStorePlanLockStatus(store, subscription);

  const effectiveNotifications: DashboardNotificationItem[] = planLock.isLocked
    ? [
        {
          id: "system-plan-expired-lock",
          title: "Website Paused: Paid Plan Ended",
          message: `Your ${activePlanConfig.name} plan ended while using ${planLock.totalPremiumCount} premium component(s). Pay for next month or remove premium components to bring your website back online.`,
          time: "Action Required",
          read: false,
          type: "subscription.expired",
          link: `/dashboard/billing?renew=${planLock.requiredPlanId}`,
        },
        ...notifications,
      ]
    : notifications;

  const effectiveUnreadCount = effectiveNotifications.filter((n) => !n.read).length;

  return (
    <DashboardContext.Provider
      value={{
        store,
        user,
        subscription,
        plan: activePlanConfig,
        planLock,
        loading,
        refreshStore: fetchStoreAndUser,
        refreshSubscription: fetchSubscriptionOnly,
        isSidebarCollapsed,
        toggleSidebar,
        searchQuery,
        setSearchQuery,
        notifications: effectiveNotifications,
        unreadNotificationsCount: effectiveUnreadCount,
        markNotificationsAsRead,
        markSingleNotificationAsRead,
        refreshNotifications: fetchLiveNotifications,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return context;
}

