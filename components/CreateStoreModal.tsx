"use client";

import React, { useState, useEffect } from "react";
import { X, Sparkles, CheckCircle2, AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Logo } from "./Logo";
import { BUSINESS_CATEGORIES, getResolvedCategory } from "@/lib/businessCategories";

interface CreateStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialHandle?: string;
}

export function CreateStoreModal({ isOpen, onClose, initialHandle = "" }: CreateStoreModalProps) {
  const [handle, setHandle] = useState(initialHandle);
  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState("bakery");
  const [customCategory, setCustomCategory] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [checkingHandle, setCheckingHandle] = useState(false);
  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [handleError, setHandleError] = useState<string | null>(null);

  // Sync handle & reset modal error when opened
  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    if (initialHandle) {
      setHandle(initialHandle.toLowerCase().replace(/[^a-z0-9_-]/g, ""));
    } else {
      setHandle("");
    }
  }, [isOpen, initialHandle]);

  // Escape key close
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  // Real handle availability check
  useEffect(() => {
    const clean = handle.trim().toLowerCase();
    if (!clean || clean.length < 3) {
      setHandleAvailable(null);
      setHandleError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingHandle(true);
      setHandleError(null);
      try {
        const res = await fetch("/api/auth/check-username", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: clean }),
        });
        const data = await res.json();
        setHandleAvailable(Boolean(res.ok && data.available));
        if (!res.ok || !data.available) {
          setHandleError(data.error || "Handle is taken or reserved.");
        }
      } catch {
        setHandleAvailable(false);
        setHandleError("Could not check handle availability.");
      } finally {
        setCheckingHandle(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [handle]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanHandle = handle.trim().toLowerCase();
    if (cleanHandle.length < 3 || cleanHandle.length > 30) {
      setFormError("Store handle must be between 3 and 30 characters.");
      return;
    }
    if (handleAvailable === false) {
      setFormError(handleError || "Please pick an available store handle.");
      return;
    }
    const cleanPhone = whatsapp.replace(/[^0-9]/g, "");
    if (cleanPhone.length < 10) {
      setFormError("Please enter a valid 10-digit WhatsApp number.");
      return;
    }
    const resolved = getResolvedCategory(category, customCategory);
    window.location.href = `/signup?handle=${encodeURIComponent(cleanHandle)}&name=${encodeURIComponent(businessName.trim())}&category=${encodeURIComponent(resolved)}&whatsapp=${encodeURIComponent(whatsapp.trim())}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-stone-200/80 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top decorative gradient border */}
        <div className="h-1.5 w-full bg-gradient-to-r from-purple-500 via-indigo-500 to-purple-600" />

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-charcoal-400 hover:text-charcoal-700 hover:bg-stone-100 transition-colors"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-7 md:p-8">
          <div className="flex items-center gap-3 mb-6">
            <Logo size="sm" showWordmark={false} />
            <div>
              <span className="text-xs font-semibold tracking-wider uppercase text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200/60">
                Free Forever • 0% Commission
              </span>
              <h3 className="text-2xl font-bold text-charcoal-900 tracking-tight mt-1">
                Create your online store
              </h3>
            </div>
          </div>

          <p className="text-sm text-charcoal-500 mb-6 leading-relaxed">
            Start taking direct orders via WhatsApp in under 3 minutes. No credit card required.
          </p>

          {formError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Store Handle Input */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-700 uppercase tracking-wider mb-1.5">
                Your Store Link
              </label>
              <div className="flex items-center rounded-xl border border-stone-300 focus-within:border-purple-600 focus-within:ring-2 focus-within:ring-purple-100 bg-stone-50/50 px-3 py-2.5 transition-all">
                <span className="text-sm font-medium text-charcoal-400 select-none">
                  sellnest.store/
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  placeholder="yourbrand"
                  value={handle}
                  onChange={(e) =>
                    setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))
                  }
                  className="w-full bg-transparent text-sm font-semibold text-charcoal-900 placeholder:text-charcoal-300 focus:outline-none pl-0.5"
                />
                {checkingHandle && <Loader2 className="w-4 h-4 text-purple-600 animate-spin shrink-0" />}
                {!checkingHandle && handle.length >= 3 && handleAvailable === true && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full whitespace-nowrap">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Available
                  </span>
                )}
                {!checkingHandle && handle.length >= 3 && handleAvailable === false && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full whitespace-nowrap">
                    Unavailable
                  </span>
                )}
              </div>
              {handleError && <p className="text-[11px] text-rose-600 mt-1">{handleError}</p>}
            </div>

            {/* Brand / Business Name */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-700 uppercase tracking-wider mb-1.5">
                Brand or Seller Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. The Butter Room or Maya Ceramics"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-300 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-100 bg-stone-50/50 transition-all"
              />
            </div>

            {/* Business Category Selection */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-700 uppercase tracking-wider mb-1.5">
                What is your business about?
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-charcoal-900 bg-stone-50/50 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-100 transition-all cursor-pointer"
              >
                {BUSINESS_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon} {cat.name}
                  </option>
                ))}
              </select>

              {/* 11th Option: Other (custom input) */}
              {category === "other" && (
                <div className="mt-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
                  <input
                    type="text"
                    required
                    placeholder="Type what your business is about (e.g. Resin Art, Vintage Watches)..."
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="w-full rounded-xl border border-purple-300 px-3.5 py-2 text-xs text-charcoal-900 placeholder:text-charcoal-400 bg-purple-50/40 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-100 transition-all"
                  />
                </div>
              )}
            </div>

            {/* WhatsApp Number */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-700 uppercase tracking-wider mb-1.5">
                WhatsApp Number (for order notifications)
              </label>
              <div className="flex items-center rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm bg-stone-50/50 focus-within:border-purple-600 focus-within:ring-2 focus-within:ring-purple-100 transition-all">
                <span className="text-charcoal-400 font-medium mr-2">🇮🇳 +91</span>
                <input
                  type="tel"
                  required
                  placeholder="98765 43210"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full bg-transparent text-sm text-charcoal-900 placeholder:text-charcoal-300 focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={checkingHandle}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-purple-700 via-indigo-600 to-purple-800 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-60 text-white font-semibold text-sm py-3 px-5 rounded-xl shadow-purple-glow hover:shadow-purple-glow-lg transition-all duration-200"
              >
                <span>Create Storefront & Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="mt-4 pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-charcoal-500">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              Instant store setup
            </span>
            <span>Cancel anytime</span>
            <span>Zero commission</span>
          </div>
        </div>
      </div>
    </div>
  );
}

