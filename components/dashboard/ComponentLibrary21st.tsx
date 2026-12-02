"use client";

import React, { useState, useMemo } from "react";
import {
  Sparkles,
  Search,
  Check,
  Sliders,
  PackageCheck,
  ArrowRight,
  Lock,
  Crown,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  Trash2,
  X,
  RotateCcw,
  Layers,
} from "lucide-react";
import {
  TRENDING_21ST_COMPONENTS,
  CATEGORY_LABELS,
  ComponentCategory,
  Component21st,
  filterComponents21st,
} from "@/lib/trendingComponents21st";
import { ComponentCustomConfig } from "@/lib/types";
import { canUseComponent, ComponentPlanTier } from "@/lib/plans";

interface ComponentLibrary21stProps {
  selectedHero: string;
  onSelectHero: (heroId: string) => void;
  installedComponents: string[];
  onToggleComponent: (componentId: string) => void;
  onReorderComponents?: (nextOrder: string[]) => void;
  onInstallPack: (componentIds: string[]) => void;
  componentConfigs?: Record<string, ComponentCustomConfig>;
  onUpdateComponentConfig?: (componentId: string, config: ComponentCustomConfig | null) => void;
  currentPlanId?: string;
  onUpgradeRequired?: (targetPlan: "starter" | "pro", componentTitle: string) => void;
}

export default function ComponentLibrary21st({
  selectedHero,
  onSelectHero,
  installedComponents,
  onToggleComponent,
  onReorderComponents,
  onInstallPack,
  componentConfigs = {},
  onUpdateComponentConfig,
  currentPlanId = "free",
  onUpgradeRequired,
}: ComponentLibrary21stProps) {
  const [selectedCategory, setSelectedCategory] = useState<ComponentCategory>("all");
  const [selectedPlanTier, setSelectedPlanTier] = useState<"all" | "free" | "starter" | "pro">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingCompId, setEditingCompId] = useState<string | null>(null);
  const [draftConfig, setDraftConfig] = useState<ComponentCustomConfig>({});

  const filtered = useMemo(() => {
    return filterComponents21st(
      TRENDING_21ST_COMPONENTS,
      selectedCategory,
      searchQuery,
      selectedPlanTier
    );
  }, [selectedCategory, searchQuery, selectedPlanTier]);

  const RECOMMENDED_PACK = [
    "banner-free-shipping",
    "feat-3col-trust",
    "proof-avatar-stack",
    "badge-whatsapp-pulse",
    "feat-order-steps",
  ];

  const handleHeroSelect = (hero: { id: string; name: string; requiredPlan: ComponentPlanTier }) => {
    if (!canUseComponent(currentPlanId, hero.requiredPlan)) {
      onUpgradeRequired?.(
        hero.requiredPlan === "starter" ? "starter" : "pro",
        `${hero.name} Hero`
      );
      return;
    }
    onSelectHero(hero.id);
  };

  const handleComponentAction = (comp: Component21st) => {
    const isAccessible = canUseComponent(currentPlanId, comp.requiredPlan);
    if (!isAccessible) {
      onUpgradeRequired?.(
        comp.requiredPlan === "starter" ? "starter" : "pro",
        comp.name
      );
      return;
    }
    if (comp.category === "hero") {
      onSelectHero(selectedHero === comp.id ? "default" : comp.id);
      return;
    }
    onToggleComponent(comp.id);
  };

  const handleInstallPackClick = () => {
    const restrictedComponent = RECOMMENDED_PACK
      .map((id) => TRENDING_21ST_COMPONENTS.find((c) => c.id === id))
      .find((c) => c && !canUseComponent(currentPlanId, c.requiredPlan));

    if (restrictedComponent) {
      onUpgradeRequired?.(
        restrictedComponent.requiredPlan === "pro" ? "pro" : "starter",
        `Trending 5-Component Pack (includes ${restrictedComponent.name})`
      );
      return;
    }
    onInstallPack(RECOMMENDED_PACK);
  };

  const moveComponent = (idx: number, delta: -1 | 1) => {
    if (!onReorderComponents) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= installedComponents.length) return;
    const next = [...installedComponents];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onReorderComponents(next);
  };

  const openCustomizer = (compId: string) => {
    setEditingCompId(compId);
    setDraftConfig({ ...(componentConfigs[compId] || {}) });
  };

  const handleSaveCustomConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompId || !onUpdateComponentConfig) return;
    onUpdateComponentConfig(editingCompId, draftConfig);
    setEditingCompId(null);
  };

  const activeHeroMeta =
    selectedHero && selectedHero !== "default"
      ? TRENDING_21ST_COMPONENTS.find((c) => c.id === selectedHero)
      : null;

  const editingMeta = editingCompId
    ? TRENDING_21ST_COMPONENTS.find((c) => c.id === editingCompId)
    : null;

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-purple-950 via-zinc-950 to-indigo-950 text-white shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-500/30 text-purple-200 text-[10px] font-bold uppercase tracking-wider border border-purple-400/30">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>No-Code Visual Builder</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black tracking-tight">
              Build Your Storefront Sections
            </h3>
            <p className="text-xs text-zinc-300 max-w-md">
              Add live working sections, customize text without coding, and reorder blocks in your own layout.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
            <span className="text-xs font-mono font-bold text-purple-300 bg-white/10 px-3 py-1 rounded-xl border border-white/10">
              {installedComponents.length} Active &bull;{" "}
              {currentPlanId === "pro"
                ? "Pro (All Unlocked)"
                : currentPlanId === "starter"
                ? "Starter (50% Unlocked)"
                : "Free Plan (Basic)"}
            </span>
            <button
              type="button"
              onClick={handleInstallPackClick}
              className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all active:scale-95"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>Install Starter Pack (5)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. PLAN TIER ENTITLEMENT STATUS BAR */}
      <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          {currentPlanId === "pro" ? (
            <Crown className="w-4 h-4 text-amber-500 shrink-0" />
          ) : currentPlanId === "starter" ? (
            <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-stone-500 shrink-0" />
          )}
          <div>
            <span className="font-bold text-zinc-900">
              Current Plan:{" "}
              {currentPlanId === "pro"
                ? "Pro Plan (₹199/mo)"
                : currentPlanId === "starter"
                ? "Starter Plan (₹99/mo)"
                : "Free Plan (₹0)"}
            </span>
            <span className="text-zinc-500 block text-[11px]">
              {currentPlanId === "pro"
                ? "All 101 live storefront blocks & all 22 heroes are unlocked."
                : currentPlanId === "starter"
                ? "50% of live storefront blocks unlocked. Upgrade to Pro for all 101."
                : "26 basic blocks unlocked. Upgrade to Starter (₹99) or Pro (₹199) for more."}
            </span>
          </div>
        </div>

        {currentPlanId !== "pro" && (
          <button
            type="button"
            onClick={() => onUpgradeRequired?.(currentPlanId === "starter" ? "pro" : "starter", "All Components")}
            className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs shrink-0 flex items-center gap-1 self-start sm:self-auto"
          >
            <span>{currentPlanId === "starter" ? "Upgrade to Pro (₹199)" : "Upgrade to Starter (₹99)"}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* 3. INSTALLED PAGE BUILDER QUEUE (Reorder & Customize without coding!) */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
              Your Active Storefront Layout
            </h4>
          </div>
          <span className="text-[11px] text-zinc-400">
            Customize text or reorder sections live
          </span>
        </div>

        {/* Active Hero Row */}
        <div className="p-2.5 rounded-xl bg-purple-50/60 border border-purple-200 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase text-purple-700 block">
              Top Hero Section
            </span>
            <span className="font-bold text-zinc-900 truncate block">
              {activeHeroMeta ? activeHeroMeta.name : "Standard Theme Hero"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {activeHeroMeta && onUpdateComponentConfig && (
              <button
                type="button"
                onClick={() => openCustomizer(activeHeroMeta.id)}
                className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-purple-700 font-bold text-[11px] hover:bg-purple-100 inline-flex items-center gap-1"
              >
                <Sliders className="w-3 h-3" />
                <span>Customize</span>
              </button>
            )}
            {activeHeroMeta && (
              <button
                type="button"
                onClick={() => onSelectHero("default")}
                className="px-2 py-1 rounded-lg bg-white border border-zinc-200 text-zinc-500 hover:text-rose-600 text-[11px] font-semibold"
                title="Reset to Standard Hero"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Installed Sections Queue */}
        {installedComponents.length === 0 ? (
          <p className="text-xs text-zinc-400 italic py-1">
            No extra sections added yet — browse below and click &quot;+ Add to Store&quot; to customize your storefront!
          </p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {installedComponents.map((id, idx) => {
              const meta = TRENDING_21ST_COMPONENTS.find((c) => c.id === id);
              const hasCustom = Boolean(
                componentConfigs[id] &&
                  Object.values(componentConfigs[id]).some((v) => Boolean(v && String(v).trim()))
              );
              return (
                <div
                  key={`${id}-${idx}`}
                  className="p-2 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold text-zinc-400 w-5 text-center">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <span className="font-bold text-zinc-800 truncate block">
                        {meta?.name || id}
                      </span>
                      <span className="text-[10px] text-zinc-400 uppercase">
                        {meta?.category || "section"}
                        {hasCustom ? " • Customized" : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onReorderComponents && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveComponent(idx, -1)}
                          className="p-1 rounded-md bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === installedComponents.length - 1}
                          onClick={() => moveComponent(idx, 1)}
                          className="p-1 rounded-md bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </>
                    )}
                    {onUpdateComponentConfig && (
                      <button
                        type="button"
                        onClick={() => openCustomizer(id)}
                        className="px-2 py-1 rounded-md bg-white border border-purple-200 text-purple-700 hover:bg-purple-50 text-[10px] font-bold inline-flex items-center gap-1"
                        title="Customize Text"
                      >
                        <Sliders className="w-3 h-3" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleComponent(id)}
                      className="p-1 rounded-md bg-white border border-zinc-200 text-zinc-400 hover:text-rose-600 hover:border-rose-200"
                      title="Remove Section"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. QUICK HERO PICKER */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Featured Hero Layouts (All 22 Available in Catalog Below)
          </h4>
          <span className="text-[11px] text-purple-600 font-semibold">
            Updates live preview instantly
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            {
              id: "default",
              name: "Standard Theme Hero",
              tag: "Free",
              requiredPlan: "free" as ComponentPlanTier,
              desc: "Classic responsive banner matching your store theme.",
            },
            {
              id: "hero-split-showcase",
              name: "Split Image Showcase",
              tag: "Free",
              requiredPlan: "free" as ComponentPlanTier,
              desc: "Dual-column featured product photo showcase & CTA.",
            },
            {
              id: "hero-bento-grid",
              name: "Bento Grid Showcase",
              tag: "Starter (₹99)",
              requiredPlan: "starter" as ComponentPlanTier,
              desc: "Asymmetric cards showing live menu & delivery metrics.",
            },
            {
              id: "hero-ambient-glow",
              name: "Ambient Glow Radial",
              tag: "Pro (₹199)",
              requiredPlan: "pro" as ComponentPlanTier,
              desc: "Luxury dark radial glow banner with WhatsApp CTA.",
            },
          ].map((h) => {
            const isSelected = selectedHero === h.id;
            const isAccessible = canUseComponent(currentPlanId, h.requiredPlan);

            return (
              <div
                key={h.id}
                onClick={() => handleHeroSelect(h)}
                className={`p-3 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  isSelected
                    ? "border-purple-600 bg-purple-50/70 shadow-xs ring-1 ring-purple-600"
                    : !isAccessible
                    ? "border-zinc-200 bg-stone-50/60 opacity-85 hover:opacity-100 hover:border-amber-300"
                    : "border-zinc-200 bg-white hover:border-zinc-300"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1 gap-1">
                    <span className="font-bold text-xs text-zinc-900 flex items-center gap-1">
                      {!isAccessible && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                      <span>{h.name}</span>
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                        h.requiredPlan === "free"
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : h.requiredPlan === "starter"
                          ? "bg-purple-50 text-purple-700 border border-purple-200"
                          : "bg-amber-50 text-amber-900 border border-amber-200"
                      }`}
                    >
                      {h.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">{h.desc}</p>
                </div>

                <div className="mt-3 pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px]">
                  <span
                    className={
                      isSelected
                        ? "font-bold text-purple-700"
                        : !isAccessible
                        ? "font-bold text-amber-700"
                        : "text-zinc-500"
                    }
                  >
                    {isSelected
                      ? "✓ Active Hero"
                      : !isAccessible
                      ? `Unlock (${h.requiredPlan === "starter" ? "₹99" : "₹199"})`
                      : "Click to Activate"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. FILTER & SEARCH BAR */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mr-1">
              Filter:
            </span>
            {[
              { id: "all", label: "All (101)" },
              { id: "free", label: "Free" },
              { id: "starter", label: "Starter ₹99" },
              { id: "pro", label: "Pro ₹199" },
            ].map((tab) => {
              const active = selectedPlanTier === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedPlanTier(tab.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    active
                      ? "bg-purple-600 text-white shadow-xs"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <span className="text-[11px] text-zinc-400 font-mono">
            {filtered.length} components
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search blocks (e.g. countdown, shipping, carousel, bulk form, footer)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-zinc-200 focus:outline-none focus:border-purple-600 text-xs bg-white shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs"
            >
              &times;
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {(Object.keys(CATEGORY_LABELS) as ComponentCategory[]).map((cat) => {
            const meta = CATEGORY_LABELS[cat];
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? "bg-zinc-900 text-white shadow-xs"
                    : "bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                <span>{meta.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                    isSelected ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-500"
                  }`}
                >
                  {meta.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. COMPONENT CARDS GRID (No raw source code — ready-to-install & customize!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((comp) => {
          const isHero = comp.category === "hero";
          const isInstalled = isHero
            ? selectedHero === comp.id
            : installedComponents.includes(comp.id);
          const isAccessible = canUseComponent(currentPlanId, comp.requiredPlan);

          return (
            <div
              key={comp.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between bg-white shadow-2xs ${
                isInstalled
                  ? "border-purple-500 ring-1 ring-purple-400/50 bg-purple-50/20"
                  : !isAccessible
                  ? "border-zinc-200/90 bg-stone-50/40"
                  : "border-zinc-200 hover:border-zinc-300"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1 flex-wrap">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100">
                    {comp.category.replace("_", " ").toUpperCase()}
                  </span>

                  <div className="flex items-center gap-1">
                    {comp.requiredPlan === "free" && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Free
                      </span>
                    )}
                    {comp.requiredPlan === "starter" && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                        Starter (₹99)
                      </span>
                    )}
                    {comp.requiredPlan === "pro" && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-50 to-orange-50 text-amber-900 border border-amber-300">
                        PRO (₹199)
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h5 className="font-bold text-xs sm:text-sm text-zinc-900 leading-snug flex items-center gap-1">
                    {!isAccessible && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                    <span>{comp.name}</span>
                  </h5>
                </div>

                <p className="text-xs text-zinc-600 line-clamp-2 leading-relaxed">
                  {comp.description}
                </p>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {comp.tags.slice(0, 3).map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-[9px] px-1.5 py-0.5 rounded-md bg-zinc-100 text-zinc-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                {isInstalled && onUpdateComponentConfig ? (
                  <button
                    type="button"
                    onClick={() => openCustomizer(comp.id)}
                    className="px-2.5 py-1.5 rounded-xl border border-purple-200 bg-white hover:bg-purple-50 text-purple-700 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>Customize</span>
                  </button>
                ) : (
                  <span className="text-[10px] text-zinc-400 font-medium">
                    {isHero ? "Replaces top hero" : "Ready-to-use section"}
                  </span>
                )}

                {!isAccessible ? (
                  <button
                    type="button"
                    onClick={() => handleComponentAction(comp)}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 active:scale-95"
                  >
                    <Lock className="w-3 h-3 text-amber-700" />
                    <span>{comp.requiredPlan === "starter" ? "Starter (₹99)" : "Pro (₹199)"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleComponentAction(comp)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1 ${
                      isInstalled
                        ? "bg-purple-600 text-white hover:bg-purple-700"
                        : "bg-zinc-900 text-white hover:bg-black"
                    }`}
                  >
                    {isInstalled ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{isHero ? "Active Hero" : "Added"}</span>
                      </>
                    ) : (
                      <span>{isHero ? "Use Hero" : "+ Add to Store"}</span>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* NO-CODE SECTION CUSTOMIZER MODAL */}
      {editingCompId && editingMeta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveCustomConfig}
            className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">
                  No-Code Section Editor
                </span>
                <h4 className="text-base font-bold text-zinc-950 mt-1">{editingMeta.name}</h4>
                <p className="text-xs text-zinc-500">
                  Leave any field blank to use SellNest&apos;s smart default text.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCompId(null)}
                className="p-1 text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-zinc-700 block mb-1">Custom Headline / Title</label>
                <input
                  type="text"
                  placeholder={editingMeta.defaultHeadline || `Custom title for ${editingMeta.name}`}
                  value={draftConfig.headline || ""}
                  onChange={(e) => setDraftConfig((prev) => ({ ...prev, headline: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:border-purple-600"
                />
              </div>

              <div>
                <label className="font-bold text-zinc-700 block mb-1">Subtitle / Message</label>
                <textarea
                  rows={2}
                  placeholder={editingMeta.description}
                  value={draftConfig.subheadline || ""}
                  onChange={(e) => setDraftConfig((prev) => ({ ...prev, subheadline: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:border-purple-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">Button Text</label>
                  <input
                    type="text"
                    placeholder="e.g. Order on WhatsApp"
                    value={draftConfig.ctaText || ""}
                    onChange={(e) => setDraftConfig((prev) => ({ ...prev, ctaText: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:border-purple-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">Badge / Tag Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Fresh Today"
                    value={draftConfig.badgeText || ""}
                    onChange={(e) => setDraftConfig((prev) => ({ ...prev, badgeText: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:border-purple-600"
                  />
                </div>
              </div>

              {(editingMeta.category === "footer" || editingMeta.category === "features") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-zinc-700 block mb-1">Hours / Dispatch Note</label>
                    <input
                      type="text"
                      placeholder="e.g. 9 AM – 9 PM Daily"
                      value={draftConfig.hours || ""}
                      onChange={(e) => setDraftConfig((prev) => ({ ...prev, hours: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:border-purple-600"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-zinc-700 block mb-1">Studio Location</label>
                    <input
                      type="text"
                      placeholder="e.g. Indiranagar, Bengaluru"
                      value={draftConfig.address || ""}
                      onChange={(e) => setDraftConfig((prev) => ({ ...prev, address: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:border-purple-600"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => {
                  onUpdateComponentConfig?.(editingCompId, null);
                  setEditingCompId(null);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCompId(null)}
                  className="px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm"
                >
                  Apply to Preview
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
