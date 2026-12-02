"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  Star,
  Check,
  Clock,
  Truck,
  MessageCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ShoppingBag,
  Share2,
  Copy,
  ArrowUp,
  Bookmark,
  Instagram,
  QrCode,
  X,
  Plus,
  Send,
  MapPin,
  Leaf,
  Award,
  Users,
  Calendar,
} from "lucide-react";
import { Store, Product, ComponentCustomConfig } from "@/lib/types";
import { formatINR, getWhatsAppUrl, copyToClipboard, sanitizeExternalUrl } from "@/lib/utils";
import { PAYMENT_CONFIG } from "@/lib/paymentConfig";
import { TRENDING_21ST_COMPONENTS } from "@/lib/trendingComponents21st";

export interface SectionRenderContext {
  componentId: string;
  store: Partial<Store>;
  products: Product[];
  primaryColor: string;
  secondaryColor: string;
  whatsappUrl: string;
  hasWhatsApp: boolean;
  isPreview: boolean;
  cartItemCount: number;
  cartSubtotal: number;
  config?: ComponentCustomConfig;
  onAddToCart?: (productId: string, e?: React.MouseEvent) => void;
  onOpenCart?: () => void;
  onFilterDietary?: (egglessOnly: boolean) => void;
  onJumpToProducts?: () => void;
}

/* ============================================================================
 * BANNER COMPONENTS (12 variants)
 * ========================================================================== */
function CountdownBanner({ ctx }: { ctx: SectionRenderContext }) {
  const [secsLeft, setSecsLeft] = useState(4 * 3600 + 23 * 60 + 45);
  useEffect(() => {
    const t = setInterval(() => setSecsLeft((s) => (s > 0 ? s - 1 : 4 * 3600)), 1000);
    return () => clearInterval(t);
  }, []);
  const hrs = String(Math.floor(secsLeft / 3600)).padStart(2, "0");
  const mins = String(Math.floor((secsLeft % 3600) / 60)).padStart(2, "0");
  const secs = String(secsLeft % 60).padStart(2, "0");
  const text = ctx.config?.headline?.trim() || "Flash Drop Ending Soon — Order Fresh Today";

  return (
    <div className="bg-gradient-to-r from-rose-600 via-purple-700 to-indigo-700 text-white py-2.5 px-4 text-xs font-semibold">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-center gap-3 text-center">
        <span>🔥 {text}</span>
        <span className="font-mono font-bold bg-black/30 px-2.5 py-0.5 rounded-lg border border-white/20">
          {hrs}:{mins}:{secs}
        </span>
      </div>
    </div>
  );
}

function FreeShippingProgressBanner({ ctx }: { ctx: SectionRenderContext }) {
  const threshold = 1000;
  const remaining = Math.max(0, threshold - ctx.cartSubtotal);
  const pct = Math.min(100, Math.round((ctx.cartSubtotal / threshold) * 100));

  return (
    <div className="max-w-4xl mx-auto px-4 my-4">
      <div className="p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 text-emerald-950 space-y-2 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-bold gap-2">
          <span className="flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {remaining === 0
                ? ctx.config?.ctaText || "🎉 Free doorstep delivery unlocked on your bag!"
                : ctx.config?.headline ||
                  `Add ${formatINR(remaining)} more to unlock FREE delivery (₹${threshold}+)!`}
            </span>
          </span>
          <span className="font-mono text-[11px] text-emerald-700">{pct}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-emerald-200/70 overflow-hidden">
          <div
            className="h-full bg-emerald-600 transition-all duration-300 rounded-full"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function MultiMessageSliderBanner({ ctx }: { ctx: SectionRenderContext }) {
  const messages = [
    ctx.config?.headline || `✨ Handcrafted fresh by ${ctx.store.name || "our studio"}`,
    ctx.config?.subheadline || "🚚 Free doorstep delivery on orders ₹1,000+",
    "💬 Instant UPI & WhatsApp order confirmation",
  ];
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % messages.length), 3500);
    return () => clearInterval(t);
  }, [messages.length]);

  return (
    <div className="bg-zinc-900 text-white py-2 px-4 text-xs font-medium">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIdx((i) => (i - 1 + messages.length) % messages.length)}
          className="p-1 text-zinc-400 hover:text-white"
          aria-label="Previous announcement"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="text-center truncate">{messages[idx]}</span>
        <button
          type="button"
          onClick={() => setIdx((i) => (i + 1) % messages.length)}
          className="p-1 text-zinc-400 hover:text-white"
          aria-label="Next announcement"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function DismissibleBanner({ ctx }: { ctx: SectionRenderContext }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="max-w-4xl mx-auto px-4 my-3">
      <div
        className="px-4 py-2.5 rounded-2xl text-white text-xs font-semibold flex items-center justify-between gap-3 shadow-sm"
        style={{ backgroundColor: ctx.primaryColor }}
      >
        <span className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>
            {ctx.config?.headline || `Welcome to ${ctx.store.name || "our store"}! Pre-orders are open today.`}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1 rounded-lg hover:bg-white/20"
          aria-label="Dismiss announcement"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function BannerSection({ ctx }: { ctx: SectionRenderContext }) {
  const storeName = ctx.store.name || "Artisan Store";
  const headline = ctx.config?.headline?.trim();
  switch (ctx.componentId) {
    case "banner-countdown-sale":
      return <CountdownBanner ctx={ctx} />;
    case "banner-free-shipping":
      return <FreeShippingProgressBanner ctx={ctx} />;
    case "banner-multimessage-slider":
      return <MultiMessageSliderBanner ctx={ctx} />;
    case "banner-dismissible-pill":
      return <DismissibleBanner ctx={ctx} />;
    case "banner-whatsapp-status":
      return (
        <div className="bg-emerald-50 border-y border-emerald-200 py-2 px-4 text-xs text-emerald-900">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-center gap-3 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>{headline || `${storeName} is online on WhatsApp • Fast replies`}</span>
            </span>
            {ctx.hasWhatsApp && (
              <a
                href={ctx.whatsappUrl}
                target={ctx.isPreview ? "_self" : "_blank"}
                rel="noreferrer"
                onClick={(e) => ctx.isPreview && e.preventDefault()}
                className="underline font-bold text-emerald-700 hover:text-emerald-900"
              >
                {ctx.config?.ctaText || "Message Maker"} &rarr;
              </a>
            )}
          </div>
        </div>
      );
    case "banner-shimmer-gradient":
    case "banner-neon-glow":
      return (
        <div
          className="py-2.5 px-4 text-center text-xs font-bold text-white shadow-sm"
          style={{
            background: `linear-gradient(90deg, ${ctx.primaryColor}, ${ctx.secondaryColor}, ${ctx.primaryColor})`,
          }}
        >
          <span>{headline || `✨ Special Batch Open at ${storeName} — Zero Marketplace Fees`}</span>
        </div>
      );
    case "banner-centered-minimal":
    case "banner-location-distance":
    case "banner-seasonal-ribbon":
    case "banner-welcome-toast":
      return (
        <div className="bg-stone-100 border-y border-stone-200 py-2 px-4 text-center text-xs text-zinc-800 font-semibold">
          <span>
            {headline ||
              (ctx.componentId === "banner-location-distance"
                ? `📍 Fresh local dispatch from ${storeName} — Same-day & scheduled delivery slots`
                : ctx.componentId === "banner-seasonal-ribbon"
                ? `🎉 Festive Specials Available Now at ${storeName}`
                : ctx.componentId === "banner-welcome-toast"
                ? `👋 First time ordering? Tap any item below to build your WhatsApp bag!`
                : `Small-batch artisanal menu by ${storeName}`)}
          </span>
        </div>
      );
    default:
      return (
        <div className="w-full bg-zinc-950 text-white py-2.5 overflow-hidden border-b border-zinc-800 text-xs font-semibold select-none">
          <div className="flex w-max items-center gap-8 whitespace-nowrap animate-marquee">
            <div className="flex items-center gap-8">
              <span>{headline || `✨ Handcrafted with Care by ${storeName}`}</span>
              <span>&bull;</span>
              <span>🚚 Free Doorstep Delivery on ₹1,000+ Orders</span>
              <span>&bull;</span>
              <span>⚡ Instant Order Confirmation via WhatsApp</span>
              <span>&bull;</span>
              <span>🛡️ Direct Maker Pricing — Zero Marketplace Fees</span>
            </div>
            <div className="flex items-center gap-8" aria-hidden="true">
              <span>{headline || `✨ Handcrafted with Care by ${storeName}`}</span>
              <span>&bull;</span>
              <span>🚚 Free Doorstep Delivery on ₹1,000+ Orders</span>
              <span>&bull;</span>
              <span>⚡ Instant Order Confirmation via WhatsApp</span>
              <span>&bull;</span>
              <span>🛡️ Direct Maker Pricing — Zero Marketplace Fees</span>
            </div>
          </div>
        </div>
      );
  }
}

/* ============================================================================
 * BENTO & INTERACTIVE PRODUCT WIDGETS (16 variants — uses real store products!)
 * ========================================================================== */
function BeforeAfterSlider({ ctx }: { ctx: SectionRenderContext }) {
  const [split, setSplit] = useState(50);
  const topProds = ctx.products.filter((p) => p.is_active !== false);
  const imgA =
    topProds[0]?.image_url ||
    "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80";
  const imgB =
    topProds[1]?.image_url ||
    ctx.store.banner_url ||
    "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=900&q=80";

  return (
    <section className="max-w-4xl mx-auto px-4 my-8">
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-zinc-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-bold text-base text-zinc-900">
              {ctx.config?.headline || "Crafted From Scratch"}
            </h4>
            <p className="text-xs text-zinc-500">
              {ctx.config?.subheadline || "Drag the slider to compare studio textures and finished creations"}
            </p>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
            Interactive
          </span>
        </div>
        <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden select-none border border-zinc-200">
          <img src={imgB} alt="Finished craft" className="absolute inset-0 w-full h-full object-cover" />
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          >
            <img src={imgA} alt="Signature craft" className="w-full h-full object-cover" />
          </div>
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg"
            style={{ left: `${split}%` }}
          />
          <input
            type="range"
            min={10}
            max={90}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Compare craft slider"
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
          />
        </div>
      </div>
    </section>
  );
}

function ThumbnailProductCard({ ctx }: { ctx: SectionRenderContext }) {
  const activeProds = ctx.products.filter((p) => p.is_active !== false);
  const target = activeProds[0];
  const gallery = target
    ? Array.from(new Set([target.image_url, ...(target.images || [])].filter(Boolean) as string[]))
    : [];
  const [imgIdx, setImgIdx] = useState(0);

  if (!target) return null;
  const activeImg = gallery[imgIdx] || target.image_url;

  return (
    <section className="max-w-4xl mx-auto px-4 my-8">
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-zinc-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        <div className="space-y-2.5">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200">
            {activeImg ? (
              <img src={activeImg} alt={target.name} className="w-full h-full object-cover" />
            ) : null}
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2">
              {gallery.map((g, i) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setImgIdx(i)}
                  className={`w-14 h-14 rounded-xl overflow-hidden border-2 ${
                    i === imgIdx ? "border-purple-600" : "border-transparent opacity-70"
                  }`}
                >
                  <img src={g} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-3">
          <span
            className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full text-white"
            style={{ backgroundColor: ctx.primaryColor }}
          >
            {ctx.config?.badgeText || "Maker's Spotlight"}
          </span>
          <h4 className="text-xl font-extrabold text-zinc-950">{ctx.config?.headline || target.name}</h4>
          <p className="text-xs text-zinc-600 leading-relaxed">
            {ctx.config?.subheadline || target.description || "Small-batch signature item."}
          </p>
          <div className="flex items-center justify-between pt-2">
            <span className="text-2xl font-black text-zinc-950">{formatINR(target.price)}</span>
            {ctx.onAddToCart && !target.is_sold_out && (
              <button
                type="button"
                onClick={(e) => ctx.onAddToCart?.(target.id, e)}
                className="px-4 py-2.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                style={{ backgroundColor: ctx.primaryColor }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{ctx.config?.ctaText || "Add to Bag"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function BentoSection({ ctx }: { ctx: SectionRenderContext }) {
  if (ctx.componentId === "bento-before-after") return <BeforeAfterSlider ctx={ctx} />;
  if (ctx.componentId === "bento-thumbnail-carousel") return <ThumbnailProductCard ctx={ctx} />;

  const activeProds = ctx.products.filter((p) => p.is_active !== false).slice(0, 3);
  const compMeta = TRENDING_21ST_COMPONENTS.find((c) => c.id === ctx.componentId);
  const sectionTitle = ctx.config?.headline?.trim() || compMeta?.name || "Curated Showcase";
  const sectionSub =
    ctx.config?.subheadline?.trim() ||
    compMeta?.description ||
    `Handpicked creations from ${ctx.store.name || "our studio"}`;

  if (ctx.componentId === "bento-matrix-compare") {
    return (
      <section className="max-w-5xl mx-auto px-4 my-8">
        <div className="p-6 rounded-3xl bg-white border border-zinc-200 shadow-sm space-y-4">
          <div>
            <h4 className="font-bold text-lg text-zinc-900">{sectionTitle}</h4>
            <p className="text-xs text-zinc-500">{sectionSub}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {(activeProds.length > 0 ? activeProds : []).map((prod, idx) => (
              <div
                key={prod.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 ${
                  idx === 1 ? "border-purple-400 bg-purple-50/40" : "border-zinc-200 bg-zinc-50/60"
                }`}
              >
                <div>
                  <span className="text-[10px] font-bold uppercase text-purple-700">
                    {prod.category || "Signature"}
                  </span>
                  <h5 className="font-bold text-sm text-zinc-950 mt-0.5">{prod.name}</h5>
                  <p className="text-xl font-black text-zinc-950 mt-2">{formatINR(prod.price)}</p>
                  <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">
                    {prod.description || "Crafted fresh to order."}
                  </p>
                </div>
                {ctx.onAddToCart && !prod.is_sold_out && (
                  <button
                    type="button"
                    onClick={(e) => ctx.onAddToCart?.(prod.id, e)}
                    className="w-full py-2 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1"
                    style={{ backgroundColor: ctx.primaryColor }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Bag</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 my-8">
      <div className="p-6 rounded-3xl bg-white border border-zinc-200/90 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white"
              style={{ backgroundColor: ctx.primaryColor }}
            >
              {ctx.config?.badgeText || "Bento Highlight"}
            </span>
            <h4 className="font-bold text-lg text-zinc-950 mt-1.5">{sectionTitle}</h4>
            <p className="text-xs text-zinc-500">{sectionSub}</p>
          </div>
          {ctx.onOpenCart && (
            <button
              type="button"
              onClick={ctx.onOpenCart}
              className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bag ({ctx.cartItemCount})</span>
            </button>
          )}
        </div>

        {activeProds.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeProds.map((prod, idx) => (
              <div
                key={prod.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                  idx === 0 && ctx.componentId === "bento-3col-asymmetric"
                    ? "bg-purple-50/50 border-purple-200"
                    : "bg-zinc-50/70 border-zinc-200/80 hover:bg-white hover:shadow-sm"
                }`}
              >
                <div className="flex items-start gap-3">
                  {prod.image_url ? (
                    <img
                      src={prod.image_url}
                      alt={prod.name}
                      className="w-16 h-16 rounded-xl object-cover border border-zinc-200 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-zinc-200 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-zinc-500" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      {prod.is_eggless && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          Eggless
                        </span>
                      )}
                      {ctx.componentId === "bento-urgency-card" && prod.stock_quantity > 0 && prod.stock_quantity <= 10 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                          Only {prod.stock_quantity} left
                        </span>
                      )}
                    </div>
                    <h5 className="font-bold text-sm text-zinc-950 truncate mt-0.5">{prod.name}</h5>
                    <p className="text-xs font-extrabold mt-1" style={{ color: ctx.primaryColor }}>
                      {formatINR(prod.price)}
                    </p>
                  </div>
                </div>

                {ctx.onAddToCart && (
                  <button
                    type="button"
                    disabled={prod.is_sold_out}
                    onClick={(e) => ctx.onAddToCart?.(prod.id, e)}
                    className="w-full py-2 px-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-95 transition-all"
                    style={{ backgroundColor: prod.is_sold_out ? "#71717a" : ctx.primaryColor }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{prod.is_sold_out ? "Sold Out" : ctx.config?.ctaText || "Quick Add to Bag"}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-zinc-50 border border-dashed border-zinc-300 text-xs text-zinc-500 text-center">
            Add active products in your dashboard to showcase them automatically inside this Bento grid.
          </div>
        )}
      </div>
    </section>
  );
}

/* ============================================================================
 * SOCIAL PROOF COMPONENTS (15 variants)
 * ========================================================================== */
function LiveOrderToast({ ctx }: { ctx: SectionRenderContext }) {
  const [visible, setVisible] = useState(true);
  const [idx, setIdx] = useState(0);
  const firstProd = ctx.products[0]?.name || "Artisanal Bestseller";
  const events = [
    `Ananya from Indiranagar ordered ${firstProd} • 3m ago`,
    `Rohan placed an order from ${ctx.store.name || "our store"} • 11m ago`,
    `Meera confirmed a WhatsApp order • 24m ago`,
  ];

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % events.length), 4500);
    return () => clearInterval(t);
  }, [events.length]);

  if (!visible) return null;

  return (
    <div className="fixed bottom-20 left-4 z-40 max-w-xs bg-white/95 backdrop-blur-md border border-zinc-200 rounded-2xl p-3 shadow-xl flex items-start gap-2.5 text-xs">
      <div
        className="w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0"
        style={{ backgroundColor: ctx.primaryColor }}
      >
        <ShoppingBag className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-[10px] font-bold uppercase text-emerald-700 block">Verified Order</span>
        <p className="text-zinc-800 font-medium leading-snug">{events[idx]}</p>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="text-zinc-400 hover:text-zinc-700 p-0.5"
        aria-label="Close order notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function SocialProofSection({ ctx }: { ctx: SectionRenderContext }) {
  const storeName = ctx.store.name || "Artisan Store";
  if (ctx.componentId === "proof-live-order-toast") return <LiveOrderToast ctx={ctx} />;

  if (ctx.componentId === "proof-rating-distribution") {
    const bars = [
      { stars: "5★", pct: 92 },
      { stars: "4★", pct: 6 },
      { stars: "3★", pct: 2 },
    ];
    return (
      <section className="max-w-4xl mx-auto px-4 my-8">
        <div className="p-6 rounded-3xl bg-white border border-zinc-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase text-amber-600">Customer Love</span>
            <div className="text-4xl font-black text-zinc-950">4.9 / 5.0</div>
            <p className="text-xs text-zinc-500">
              {ctx.config?.subheadline || `Based on verified WhatsApp & storefront orders at ${storeName}`}
            </p>
          </div>
          <div className="space-y-2">
            {bars.map((b) => (
              <div key={b.stars} className="flex items-center gap-2.5 text-xs">
                <span className="font-bold text-zinc-700 w-7">{b.stars}</span>
                <div className="flex-1 h-2.5 rounded-full bg-zinc-100 overflow-hidden">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${b.pct}%` }} />
                </div>
                <span className="font-mono text-zinc-500 w-9 text-right">{b.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (ctx.componentId === "proof-instagram-grid") {
    const igUrl = sanitizeExternalUrl(ctx.store.social_links?.instagram);
    const imgs = ctx.products.map((p) => p.image_url).filter(Boolean).slice(0, 4) as string[];
    return (
      <section className="max-w-6xl mx-auto px-4 my-8">
        <div className="p-6 rounded-3xl bg-white border border-zinc-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-base text-zinc-900">
                {ctx.config?.headline || `Seen on Instagram • ${storeName}`}
              </h4>
              <p className="text-xs text-zinc-500">
                {ctx.config?.subheadline || "Real community moments and fresh studio drops"}
              </p>
            </div>
            {igUrl && (
              <a
                href={igUrl}
                target={ctx.isPreview ? "_self" : "_blank"}
                rel="noreferrer"
                onClick={(e) => ctx.isPreview && e.preventDefault()}
                className="px-3.5 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 font-bold text-xs flex items-center gap-1.5"
              >
                <Instagram className="w-3.5 h-3.5" />
                <span>Follow</span>
              </a>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(imgs.length > 0
              ? imgs
              : [
                  "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=500&q=80",
                  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=500&q=80",
                  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=500&q=80",
                  "https://images.unsplash.com/photo-1486427944299-d1955d23e34d?auto=format&fit=crop&w=500&q=80",
                ]
            ).map((src, i) => (
              <div key={i} className="aspect-square rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200">
                <img src={src} alt="Community gallery" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 my-8">
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-purple-50/70 via-stone-50 to-indigo-50/70 border border-purple-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="flex -space-x-2.5">
            {[
              { txt: "AR", bg: "bg-purple-600" },
              { txt: "SM", bg: "bg-pink-500" },
              { txt: "VK", bg: "bg-indigo-600" },
              { txt: "NP", bg: "bg-emerald-600" },
            ].map((a) => (
              <div
                key={a.txt}
                className={`w-10 h-10 rounded-full ${a.bg} border-2 border-white text-xs text-white font-bold flex items-center justify-center shadow-sm`}
              >
                {a.txt}
              </div>
            ))}
          </div>
          <div>
            <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
              <span>★★★★★</span>
              <span className="text-zinc-900 font-extrabold ml-1">4.9 / 5.0</span>
            </div>
            <span className="text-xs text-zinc-600">
              {ctx.config?.headline || `Loved by returning customers of ${storeName}`}
            </span>
          </div>
        </div>

        <div className="text-xs text-zinc-700 italic border-l-2 border-purple-300 pl-4 max-w-md">
          &ldquo;
          {ctx.config?.subheadline ||
            "Super smooth WhatsApp ordering and thoughtful packaging. Definitely ordering again!"}
          &rdquo;
          <span className="block font-bold text-zinc-900 not-italic mt-1">
            — Verified Customer &bull; {storeName}
          </span>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * FEATURE, TRUST & WORKING INQUIRY FORMS (12 variants)
 * ========================================================================== */
function BulkCateringForm({ ctx }: { ctx: SectionRenderContext }) {
  const [name, setName] = useState("");
  const [guests, setGuests] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = `Hi ${ctx.store.name || "Store"}! Bulk / Event inquiry:\n• Name: ${name}\n• Quantity/Guests: ${guests}\n• Event Date: ${date}\n• Notes: ${notes}`;
    if (ctx.hasWhatsApp && !ctx.isPreview) {
      window.open(getWhatsAppUrl(ctx.store.whatsapp_number, msg), "_blank", "noopener,noreferrer");
    }
    setSent(true);
    setTimeout(() => setSent(false), 3500);
  };

  return (
    <section className="max-w-4xl mx-auto px-4 my-8">
      <form
        onSubmit={handleSubmit}
        className="p-6 sm:p-8 rounded-3xl bg-white border border-zinc-200 shadow-sm space-y-4"
      >
        <div>
          <span
            className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white"
            style={{ backgroundColor: ctx.primaryColor }}
          >
            Event &amp; Bulk Orders
          </span>
          <h4 className="font-bold text-lg text-zinc-950 mt-1.5">
            {ctx.config?.headline || `Request a Custom / Bulk Quote from ${ctx.store.name || "Us"}`}
          </h4>
          <p className="text-xs text-zinc-500">
            {ctx.config?.subheadline || "Planning a celebration, party hamper, or corporate gift box? Send details straight to WhatsApp."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input
            type="text"
            required
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-zinc-200 focus:outline-none focus:border-purple-600"
          />
          <input
            type="text"
            required
            placeholder="Boxes / Guests (e.g. 25)"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-zinc-200 focus:outline-none focus:border-purple-600"
          />
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-zinc-200 focus:outline-none focus:border-purple-600"
          />
        </div>
        <textarea
          rows={2}
          placeholder="Flavors, custom cake message, or packaging preferences..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs focus:outline-none focus:border-purple-600"
        />

        <div className="flex items-center justify-between gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-white font-bold text-xs flex items-center gap-2 shadow-sm hover:opacity-95"
            style={{ backgroundColor: ctx.primaryColor }}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{ctx.config?.ctaText || "Send Inquiry on WhatsApp"}</span>
          </button>
          {sent && (
            <span className="text-xs font-bold text-emerald-700">
              ✓ Inquiry ready{ctx.isPreview ? " (Preview mode)" : " — opened WhatsApp!"}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

function AccordionFaqSection({ ctx }: { ctx: SectionRenderContext }) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const storeName = ctx.store.name || "our store";
  const faqs = [
    {
      q: "How do I confirm my order and delivery slot?",
      a: "Place your order at checkout to generate your order code, then send the pre-filled WhatsApp message directly to us for quick confirmation.",
    },
    {
      q: "How long does delivery take?",
      a: "Orders are prepared fresh in small batches. You can choose your preferred delivery date and time slot at checkout.",
    },
    {
      q: "How does payment work?",
      a: "We accept direct UPI and share confirmation right away. Free delivery applies automatically on orders of ₹1,000 or more.",
    },
  ];

  return (
    <section className="max-w-4xl mx-auto px-4 my-10 space-y-3">
      <div className="text-center space-y-1 mb-5">
        <h3 className="text-xl font-bold text-zinc-900">
          {ctx.config?.headline || "Frequently Asked Questions"}
        </h3>
        <p className="text-xs text-zinc-500">
          {ctx.config?.subheadline || `Everything you need to know about ordering from ${storeName}`}
        </p>
      </div>
      {faqs.map((faq, idx) => (
        <div key={idx} className="p-4 rounded-2xl bg-white border border-zinc-200/90 shadow-sm">
          <button
            type="button"
            onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
            className="w-full flex items-center justify-between text-left font-bold text-xs sm:text-sm text-zinc-900"
          >
            <span>{faq.q}</span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition-transform ${
                openFaq === idx ? "rotate-180 text-purple-600" : ""
              }`}
            />
          </button>
          {openFaq === idx && (
            <p className="text-xs text-zinc-600 mt-2.5 leading-relaxed pt-2 border-t border-zinc-100">
              {faq.a}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}

function FeatureSection({ ctx }: { ctx: SectionRenderContext }) {
  const storeName = ctx.store.name || "Artisan Store";
  if (ctx.componentId === "feat-accordion-faq") return <AccordionFaqSection ctx={ctx} />;
  if (ctx.componentId === "feat-bulk-catering" || ctx.componentId === "feat-custom-cake-form") {
    return <BulkCateringForm ctx={ctx} />;
  }

  if (ctx.componentId === "feat-order-steps") {
    const steps = [
      { n: "01", title: "Pick Your Items", desc: "Choose sizes, dietary notes & add items to your bag." },
      { n: "02", title: "Select Delivery Slot", desc: "Enter delivery address and choose your date & time slot." },
      { n: "03", title: "Pay via UPI & Confirm", desc: "Order summary opens straight in WhatsApp for instant tracking." },
    ];
    return (
      <section className="max-w-5xl mx-auto px-4 my-8">
        <div className="p-6 rounded-3xl bg-white border border-zinc-200 shadow-sm space-y-5">
          <div className="text-center">
            <h4 className="font-bold text-lg text-zinc-950">
              {ctx.config?.headline || `How Ordering Works at ${storeName}`}
            </h4>
            <p className="text-xs text-zinc-500">
              {ctx.config?.subheadline || "Fast 3-step checkout with zero marketplace fees"}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {steps.map((s) => (
              <div key={s.n} className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
                <span className="font-mono text-xs font-black" style={{ color: ctx.primaryColor }}>
                  STEP {s.n}
                </span>
                <h5 className="font-bold text-sm text-zinc-900">{s.title}</h5>
                <p className="text-xs text-zinc-500 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (ctx.componentId === "feat-maker-bio") {
    return (
      <section className="max-w-5xl mx-auto px-4 my-8">
        <div className="p-6 sm:p-8 rounded-3xl bg-stone-50 border border-stone-200 flex flex-col sm:flex-row items-center gap-6">
          {ctx.store.logo_url ? (
            <img
              src={ctx.store.logo_url}
              alt={storeName}
              className="w-20 h-20 rounded-2xl object-cover border border-stone-200 shrink-0"
            />
          ) : (
            <div
              className="w-20 h-20 rounded-2xl text-white font-bold text-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: ctx.primaryColor }}
            >
              {storeName.charAt(0)}
            </div>
          )}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
              {ctx.config?.badgeText || "Meet The Maker"}
            </span>
            <h4 className="font-bold text-lg text-zinc-950">{ctx.config?.headline || `Behind ${storeName}`}</h4>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {ctx.config?.subheadline ||
                ctx.store.description ||
                `Every batch from ${storeName} is handcrafted fresh with pure ingredients and personal care.`}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto px-4 my-8">
      <div className="p-6 rounded-3xl bg-white border border-zinc-200 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
        <div className="space-y-1.5">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center mx-auto text-white shadow-sm"
            style={{ backgroundColor: ctx.primaryColor }}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-zinc-900">
            {ctx.config?.headline || "Crafted Small-Batch"}
          </h4>
          <p className="text-xs text-zinc-500">
            {ctx.config?.subheadline || `Made fresh with personal attention to quality by ${storeName}.`}
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-zinc-900">Hygiene &amp; Quality Checked</h4>
          <p className="text-xs text-zinc-500">
            Carefully sourced ingredients and transparent preparation standards.
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto shadow-sm">
            <Truck className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-sm text-zinc-900">Scheduled Doorstep Delivery</h4>
          <p className="text-xs text-zinc-500">
            {ctx.config?.hours || "Safe artisanal packaging; free delivery on orders ₹1,000+."}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * BADGE & INTERACTIVE ACTION PILLS (14 variants — all clickable & functional!)
 * ========================================================================== */
function InteractiveActionBadge({ ctx }: { ctx: SectionRenderContext }) {
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const storeSlug = ctx.store.slug || "store";
  useEffect(() => {
    try {
      setBookmarked(localStorage.getItem(`sellnest_saved_${storeSlug}`) === "1");
    } catch {}
  }, [storeSlug]);

  switch (ctx.componentId) {
    case "badge-whatsapp-pulse":
      if (!ctx.hasWhatsApp) return null;
      return (
        <div className="fixed bottom-6 right-6 z-40">
          <a
            href={ctx.whatsappUrl}
            target={ctx.isPreview ? "_self" : "_blank"}
            rel="noopener noreferrer"
            onClick={(e) => ctx.isPreview && e.preventDefault()}
            className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-2xl transition-all hover:scale-105 active:scale-95"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
            </span>
            <MessageCircle className="w-4 h-4" />
            <span>{ctx.config?.ctaText || "Chat on WhatsApp"}</span>
          </a>
        </div>
      );

    case "badge-floating-cart":
      if (!ctx.onOpenCart || ctx.cartItemCount <= 0) return null;
      return (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
          <button
            type="button"
            onClick={ctx.onOpenCart}
            className="flex items-center gap-3 px-5 py-3 rounded-full text-white font-bold text-xs shadow-2xl hover:scale-105 active:scale-95 transition-all"
            style={{ backgroundColor: ctx.primaryColor }}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {ctx.cartItemCount} item{ctx.cartItemCount === 1 ? "" : "s"} &bull; {formatINR(ctx.cartSubtotal)}
            </span>
            <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px]">View Bag &rarr;</span>
          </button>
        </div>
      );

    case "badge-back-to-top":
      return (
        <div className="fixed bottom-20 right-6 z-30">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="w-10 h-10 rounded-full bg-white border border-zinc-200 shadow-lg text-zinc-700 hover:text-zinc-950 flex items-center justify-center"
            title="Back to top"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      );

    case "badge-share-store":
    case "badge-copy-url":
      return (
        <div className="max-w-5xl mx-auto px-4 my-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              const url = typeof window !== "undefined" ? window.location.href : "";
              if (ctx.componentId === "badge-share-store" && typeof navigator !== "undefined" && navigator.share) {
                navigator.share({ title: ctx.store.name || "SellNest Store", url }).catch(() => {});
              } else {
                copyToClipboard(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-zinc-200 shadow-xs hover:bg-zinc-50 text-xs font-bold text-zinc-800"
          >
            {ctx.componentId === "badge-share-store" ? (
              <Share2 className="w-3.5 h-3.5 text-purple-600" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-purple-600" />
            )}
            <span>{copied ? "✓ Store Link Copied!" : ctx.config?.ctaText || "Share Storefront Link"}</span>
          </button>
        </div>
      );

    case "badge-bookmark-store":
      return (
        <div className="max-w-5xl mx-auto px-4 my-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              const next = !bookmarked;
              setBookmarked(next);
              try {
                localStorage.setItem(`sellnest_saved_${storeSlug}`, next ? "1" : "0");
              } catch {}
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold transition-all ${
              bookmarked
                ? "bg-purple-600 text-white border-purple-600"
                : "bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50"
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? "fill-white" : ""}`} />
            <span>{bookmarked ? "Saved Store ✓" : "Save Favorite Store"}</span>
          </button>
        </div>
      );

    case "badge-upi-fast-pay":
      return (
        <div className="max-w-5xl mx-auto px-4 my-3 flex justify-center">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-bold"
          >
            <QrCode className="w-3.5 h-3.5 text-emerald-700" />
            <span>{ctx.config?.ctaText || "Show Store UPI Payment QR"}</span>
          </button>
          {qrOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white rounded-3xl p-6 max-w-xs w-full text-center space-y-3 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-zinc-900">Quick UPI Pay</span>
                  <button type="button" onClick={() => setQrOpen(false)} className="p-1 text-zinc-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                    `upi://pay?pa=${PAYMENT_CONFIG.upiId}&pn=${encodeURIComponent(ctx.store.name || "Store")}&cu=INR`
                  )}`}
                  alt="UPI QR"
                  className="w-40 h-40 mx-auto rounded-xl border border-zinc-200 p-2"
                />
                <p className="text-xs text-zinc-500">
                  Scan with any UPI app to pay {ctx.store.name || "the store"}.
                </p>
              </div>
            </div>
          )}
        </div>
      );

    case "badge-eggless-seal":
    case "badge-gluten-free":
      return (
        <div className="max-w-5xl mx-auto px-4 my-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              ctx.onFilterDietary?.(true);
              ctx.onJumpToProducts?.();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold"
          >
            <Leaf className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              {ctx.componentId === "badge-eggless-seal"
                ? "🟢 View 100% Vegetarian / Eggless Items"
                : "🌾 Gluten-Sensitive Options Available"}
            </span>
          </button>
        </div>
      );

    case "badge-instagram-dm": {
      const ig = sanitizeExternalUrl(ctx.store.social_links?.instagram);
      if (!ig) return null;
      return (
        <div className="max-w-5xl mx-auto px-4 my-3 flex justify-center">
          <a
            href={ig}
            target={ctx.isPreview ? "_self" : "_blank"}
            rel="noreferrer"
            onClick={(e) => ctx.isPreview && e.preventDefault()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-pink-50 hover:bg-pink-100 border border-pink-200 text-pink-800 text-xs font-bold"
          >
            <Instagram className="w-3.5 h-3.5" />
            <span>DM us on Instagram</span>
          </a>
        </div>
      );
    }

    default:
      return (
        <div className="max-w-5xl mx-auto px-4 my-3 flex justify-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-zinc-200 shadow-2xs text-xs font-semibold text-zinc-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{ctx.config?.headline || `Kitchen Open • Taking Orders at ${ctx.store.name || "Store"}`}</span>
          </span>
        </div>
      );
  }
}

/* ============================================================================
 * FOOTER COMPONENTS (10 variants — rendered at the bottom of the storefront!)
 * ========================================================================== */
function VipDropFooter({ ctx }: { ctx: SectionRenderContext }) {
  const [phone, setPhone] = useState("");
  const [joined, setJoined] = useState(false);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    if (ctx.hasWhatsApp && !ctx.isPreview) {
      window.open(
        getWhatsAppUrl(
          ctx.store.whatsapp_number,
          `Hi ${ctx.store.name || "Store"}! Please add my number (${phone.trim()}) to your VIP weekend drop alerts!`
        ),
        "_blank",
        "noopener,noreferrer"
      );
    }
    setJoined(true);
    setPhone("");
  };

  return (
    <div className="bg-zinc-950 text-white py-10 px-4">
      <div className="max-w-3xl mx-auto text-center space-y-4">
        <span className="text-[10px] font-bold uppercase tracking-widest text-purple-300">
          VIP Weekend Drop Club
        </span>
        <h4 className="text-xl font-bold">
          {ctx.config?.headline || `Get early access to ${ctx.store.name || "our"} fresh drops`}
        </h4>
        <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
          <input
            type="tel"
            required
            placeholder="Your WhatsApp number..."
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-purple-400"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white"
            style={{ backgroundColor: ctx.primaryColor }}
          >
            {joined ? "Joined ✓" : ctx.config?.ctaText || "Join VIP List"}
          </button>
        </form>
      </div>
    </div>
  );
}

function FooterSection({ ctx }: { ctx: SectionRenderContext }) {
  const storeName = ctx.store.name || "Artisan Store";
  const igUrl = sanitizeExternalUrl(ctx.store.social_links?.instagram);
  const fbUrl = sanitizeExternalUrl(ctx.store.social_links?.facebook);
  const webUrl = sanitizeExternalUrl(ctx.store.social_links?.website);

  if (ctx.componentId === "footer-vip-club") return <VipDropFooter ctx={ctx} />;

  if (ctx.componentId === "footer-whatsapp-mobile") {
    return (
      <div className="bg-emerald-950 text-white py-8 px-4 text-center">
        <div className="max-w-3xl mx-auto space-y-3">
          <h4 className="text-lg font-bold">{ctx.config?.headline || `Order Fast via WhatsApp — ${storeName}`}</h4>
          <p className="text-xs text-emerald-200">
            {ctx.config?.subheadline || "Direct communication with the maker for custom notes & quick delivery"}
          </p>
          {ctx.hasWhatsApp && (
            <a
              href={ctx.whatsappUrl}
              target={ctx.isPreview ? "_self" : "_blank"}
              rel="noreferrer"
              onClick={(e) => ctx.isPreview && e.preventDefault()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{ctx.config?.ctaText || "Message on WhatsApp"}</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  if (ctx.componentId === "footer-live-status-clock") {
    const hour = new Date().getHours();
    const isOpen = hour >= 9 && hour < 21;
    return (
      <div className="bg-zinc-50 border-t border-zinc-200 py-5 px-4 text-center text-xs">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold ${
              isOpen ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{isOpen ? "Open Now • Taking Orders" : "Pre-Order Mode • Next Day Dispatch"}</span>
          </span>
          <span className="text-zinc-500">{ctx.config?.hours || "Studio Hours: 9:00 AM – 9:00 PM"}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-zinc-50 border-t border-zinc-200 py-10 px-4">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-zinc-600">
        <div className="space-y-2">
          <h4 className="font-bold text-sm text-zinc-950">{storeName}</h4>
          <p className="leading-relaxed">
            {ctx.config?.subheadline || ctx.store.description || "Small-batch handcrafted store."}
          </p>
          {ctx.config?.address && (
            <p className="flex items-center gap-1.5 text-zinc-500">
              <MapPin className="w-3.5 h-3.5" />
              <span>{ctx.config.address}</span>
            </p>
          )}
        </div>

        <div className="space-y-2">
          <h5 className="font-bold text-zinc-900 uppercase tracking-wider text-[11px]">Quick Links</h5>
          <div className="flex flex-col gap-1.5">
            {!ctx.isPreview && ctx.store.slug && (
              <Link href={`/store/${ctx.store.slug}/track`} className="hover:text-zinc-950">
                Track My Order
              </Link>
            )}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="text-left hover:text-zinc-950"
            >
              Back to Top &uarr;
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <h5 className="font-bold text-zinc-900 uppercase tracking-wider text-[11px]">Connect</h5>
          <div className="flex flex-wrap gap-2">
            {ctx.hasWhatsApp && (
              <a
                href={ctx.whatsappUrl}
                target={ctx.isPreview ? "_self" : "_blank"}
                rel="noreferrer"
                onClick={(e) => ctx.isPreview && e.preventDefault()}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200"
              >
                WhatsApp
              </a>
            )}
            {igUrl && (
              <a
                href={igUrl}
                target={ctx.isPreview ? "_self" : "_blank"}
                rel="noreferrer"
                onClick={(e) => ctx.isPreview && e.preventDefault()}
                className="px-3 py-1.5 rounded-lg bg-pink-50 text-pink-800 font-semibold border border-pink-200"
              >
                Instagram
              </a>
            )}
            {fbUrl && (
              <a
                href={fbUrl}
                target={ctx.isPreview ? "_self" : "_blank"}
                rel="noreferrer"
                onClick={(e) => ctx.isPreview && e.preventDefault()}
                className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-800 font-semibold border border-blue-200"
              >
                Facebook
              </a>
            )}
            {webUrl && (
              <a
                href={webUrl}
                target={ctx.isPreview ? "_self" : "_blank"}
                rel="noreferrer"
                onClick={(e) => ctx.isPreview && e.preventDefault()}
                className="px-3 py-1.5 rounded-lg bg-zinc-100 text-zinc-800 font-semibold border border-zinc-200"
              >
                Website
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * DISPATCHER BY COMPONENT ID
 * ========================================================================== */
export function RenderInstalled21stSection({ ctx }: { ctx: SectionRenderContext }) {
  const id = ctx.componentId;
  if (id.startsWith("banner-")) return <BannerSection ctx={ctx} />;
  if (id.startsWith("bento-")) return <BentoSection ctx={ctx} />;
  if (id.startsWith("proof-")) return <SocialProofSection ctx={ctx} />;
  if (id.startsWith("feat-")) return <FeatureSection ctx={ctx} />;
  if (id.startsWith("badge-")) return <InteractiveActionBadge ctx={ctx} />;
  if (id.startsWith("footer-")) return <FooterSection ctx={ctx} />;
  return null;
}

