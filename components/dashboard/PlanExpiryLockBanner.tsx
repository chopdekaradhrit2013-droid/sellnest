"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CreditCard,
  Trash2,
  Loader2,
  X,
  CheckCircle2,
  Layers,
} from "lucide-react";
import { useDashboard } from "@/lib/DashboardContext";
import { PLANS } from "@/lib/plans";
import { removeStorePremiumComponents } from "@/lib/dashboardService";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function PlanExpiryLockBanner() {
  const { store, plan, planLock, refreshStore } = useDashboard();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [restoredSuccess, setRestoredSuccess] = useState(false);

  if (!planLock.isLocked || !store) {
    if (restoredSuccess) {
      return (
        <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Premium components were removed. Your storefront is back online on the Free plan!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRestoredSuccess(false)}
            className="text-emerald-700 hover:text-emerald-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      );
    }
    return null;
  }

  const requiredPlan = PLANS[planLock.requiredPlanId] || PLANS.starter;
  const usedNames = planLock.allPremiumUsed.slice(0, 4).map((c) => c.name);
  const extraCount = Math.max(0, planLock.totalPremiumCount - usedNames.length);

  const handleRemovePremium = async () => {
    if (!store?.id) return;
    setRemoving(true);
    setErrorMsg(null);

    try {
      if (!isSupabaseConfigured()) {
        const resLocal = await removeStorePremiumComponents(store.id, store.seller_id);
        if (resLocal.error) {
          setErrorMsg(resLocal.error);
          setRemoving(false);
          return;
        }
      } else {
        const res = await fetch("/api/subscriptions/remove-premium", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storeId: store.id }),
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          setErrorMsg(data.error || "Failed to remove premium components.");
          setRemoving(false);
          return;
        }
      }

      await refreshStore();
      setConfirmOpen(false);
      setRestoredSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.message || "Unexpected error while removing premium components.");
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-4 sm:p-5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 shadow-sm animate-in fade-in">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 border border-rose-200">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-600 text-white">
                  Website Temporarily Unavailable
                </span>
                <span className="text-xs font-bold text-rose-900">
                  Your {plan.name} plan has ended
                </span>
              </div>
              <p className="text-xs text-rose-900 leading-relaxed max-w-3xl">
                Visitors entering your storefront currently see a{" "}
                <strong>&quot;Site Temporarily Unavailable&quot;</strong> page because your store still uses{" "}
                <strong>{planLock.totalPremiumCount} premium component(s)</strong> (
                {usedNames.join(", ")}
                {extraCount > 0 ? ` +${extraCount} more` : ""}).{" "}
                <strong>You have two options to bring your website back online:</strong>{" "}
                pay again for the next month ({requiredPlan.name} ₹{requiredPlan.priceMonthly}/mo), or remove all premium components.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <Link
              href={`/dashboard/billing?renew=${requiredPlan.id}`}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <CreditCard className="w-4 h-4" />
              <span>Pay for Next Month (₹{requiredPlan.priceMonthly})</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setConfirmOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-rose-100/70 text-rose-800 border border-rose-300 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Premium Components</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Option 2: Remove Premium Components */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-md w-full p-6 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-charcoal-950">
                    Remove Premium Components?
                  </h3>
                  <p className="text-xs text-charcoal-500">
                    Restore your site on the Free plan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-charcoal-700">
              <p className="leading-relaxed">
                Your store will switch to the <strong>Free plan</strong> and go back online immediately, but these paid components will be removed:
              </p>

              <div className="max-h-44 overflow-y-auto rounded-2xl bg-stone-50 border border-stone-200 p-3 space-y-1.5">
                {planLock.allPremiumUsed.map((comp) => (
                  <div
                    key={`${comp.kind}-${comp.id}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-charcoal-900 truncate">
                      {comp.kind === "hero" ? `Hero: ${comp.name}` : comp.name}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 shrink-0">
                      {comp.requiredPlan}
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-charcoal-500">
                Want to keep your design instead? Choose{" "}
                <Link
                  href={`/dashboard/billing?renew=${requiredPlan.id}`}
                  onClick={() => setConfirmOpen(false)}
                  className="text-purple-700 font-bold hover:underline"
                >
                  Pay for Next Month
                </Link>{" "}
                via UPI (<span className="font-mono">chopdekaradhrit@fam</span>).
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={removing}
                onClick={() => setConfirmOpen(false)}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl border border-stone-200 text-xs font-bold text-charcoal-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={handleRemovePremium}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {removing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove &amp; Go Live</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

