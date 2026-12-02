"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Star,
  Check,
  Clock,
  Truck,
  MessageCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Award,
  ShoppingBag,
} from "lucide-react";
import { Store, Product, ComponentCustomConfig } from "@/lib/types";
import { formatINR } from "@/lib/utils";
import { TRENDING_21ST_COMPONENTS } from "@/lib/trendingComponents21st";

export interface Hero21stProps {
  heroId: string;
  store: Partial<Store>;
  products?: Product[];
  primaryColor: string;
  secondaryColor: string;
  whatsappUrl: string;
  hasWhatsApp: boolean;
  isPreview: boolean;
  config?: ComponentCustomConfig;
  onAddToCart?: (productId: string, e?: React.MouseEvent) => void;
  onJumpToProducts?: () => void;
}

export function Hero21stVariants({
  heroId,
  store,
  products = [],
  primaryColor,
  secondaryColor,
  whatsappUrl,
  hasWhatsApp,
  isPreview,
  config,
  onAddToCart,
  onJumpToProducts,
}: Hero21stProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [taglineIdx, setTaglineIdx] = useState(0);

  const heroMeta = TRENDING_21ST_COMPONENTS.find((c) => c.id === heroId);
  const storeName = config?.headline?.trim() || store.name || "Artisan Store";
  const description =
    config?.subheadline?.trim() ||
    store.description ||
    "Small-batch artisanal creations crafted with authentic ingredients and personal care.";
  const ctaLabel = config?.ctaText?.trim() || "Order Directly via WhatsApp";
  const badgeText =
    config?.badgeText?.trim() ||
    heroMeta?.defaultHeadline ||
    store.business_category ||
    "Direct Maker Storefront";
  const bannerUrl =
    store.banner_url ||
    "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80";

  const activeProducts = products.filter((p) => p.is_active !== false);
  const featured = activeProducts[0];

  useEffect(() => {
    if (heroId !== "hero-interactive-tagline") return;
    const t = setInterval(() => setTaglineIdx((i) => (i + 1) % 3), 2600);
    return () => clearInterval(t);
  }, [heroId]);

  const handleWaClick = (e: React.MouseEvent) => {
    if (!hasWhatsApp || isPreview) e.preventDefault();
  };

  const scrollToMenu = () => {
    if (onJumpToProducts) {
      onJumpToProducts();
      return;
    }
    const el = document.getElementById("all-products");
    el?.scrollIntoView({ behavior: "smooth" });
  };

  // 1. Dark Atmospheric / Glow Heroes
  if (
    heroId === "hero-ambient-glow" ||
    heroId === "hero-spotlight-radial" ||
    heroId === "hero-cyberpunk-neon"
  ) {
    const isNeon = heroId === "hero-cyberpunk-neon";
    const isSpotlight = heroId === "hero-spotlight-radial";
    return (
      <section
        className={`relative overflow-hidden py-16 sm:py-24 bg-zinc-950 text-white rounded-3xl my-4 mx-4 sm:mx-6 shadow-2xl ${
          isNeon ? "border-2" : "border border-zinc-800/80"
        }`}
        style={isNeon ? { borderColor: primaryColor, boxShadow: `0 0 40px -10px ${primaryColor}66` } : undefined}
      >
        <div
          className={`absolute ${
            isSpotlight ? "-top-32 left-1/2 -translate-x-1/2 w-[700px] h-[400px]" : "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] animate-pulse"
          } blur-[130px] rounded-full pointer-events-none opacity-40`}
          style={{ backgroundColor: primaryColor }}
        />
        <div
          className="absolute bottom-0 right-1/4 w-[320px] h-[320px] blur-[120px] rounded-full pointer-events-none opacity-25"
          style={{ backgroundColor: secondaryColor }}
        />

        <div className="relative z-10 max-w-4xl mx-auto px-6 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-purple-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>{badgeText}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight">
            {storeName}
          </h1>

          <p className="text-zinc-300 text-sm sm:text-lg max-w-2xl mx-auto leading-relaxed">
            {description}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {hasWhatsApp && (
              <a
                href={whatsappUrl}
                target={isPreview ? "_self" : "_blank"}
                rel="noopener noreferrer"
                onClick={handleWaClick}
                className="px-6 py-3 rounded-2xl text-white font-bold text-sm shadow-xl flex items-center gap-2 active:scale-95 transition-all"
                style={{ backgroundColor: primaryColor }}
              >
                <MessageCircle className="w-4 h-4" />
                <span>{ctaLabel}</span>
              </a>
            )}
            <button
              type="button"
              onClick={scrollToMenu}
              className="px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/20 text-white font-semibold text-sm transition-all"
            >
              Explore Catalog ({activeProducts.length}) &darr;
            </button>
          </div>

          <div className="pt-4 flex flex-wrap justify-center gap-6 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <strong className="text-white">Direct Maker Quality</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-purple-400" />
              <span>Freshly Crafted &bull; Direct Dispatch</span>
            </span>
          </div>
        </div>
      </section>
    );
  }

  // 2. Interactive Product Carousel Hero (real slides from store products)
  if (heroId === "hero-carousel-slides") {
    const slides = activeProducts.length > 0 ? activeProducts.slice(0, 5) : [];
    const currentSlide = slides[slideIdx % Math.max(1, slides.length)];

    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="rounded-3xl bg-zinc-950 text-white overflow-hidden shadow-2xl border border-zinc-800 grid grid-cols-1 md:grid-cols-2 items-center">
          <div className="p-8 sm:p-12 space-y-5">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{badgeText}</span>
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              {storeName}
            </h1>
            <p className="text-zinc-300 text-sm leading-relaxed">{description}</p>

            {currentSlide && (
              <div className="p-4 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-purple-300 font-bold block">
                    Featured Slide #{(slideIdx % slides.length) + 1}
                  </span>
                  <p className="font-bold text-sm truncate">{currentSlide.name}</p>
                  <p className="text-xs text-emerald-300 font-bold">{formatINR(currentSlide.price)}</p>
                </div>
                {onAddToCart && !currentSlide.is_sold_out && (
                  <button
                    type="button"
                    onClick={(e) => onAddToCart(currentSlide.id, e)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white shrink-0 flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={scrollToMenu}
                className="px-5 py-2.5 rounded-xl bg-white text-zinc-950 font-bold text-xs sm:text-sm hover:bg-zinc-100 transition-colors"
              >
                Browse All Items
              </button>
              {slides.length > 1 && (
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="relative h-72 md:h-full min-h-[340px] bg-zinc-900">
            <img
              src={currentSlide?.image_url || bannerUrl}
              alt={currentSlide?.name || storeName}
              className="w-full h-full object-cover transition-all duration-500"
            />
            {slides.length > 1 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === slideIdx % slides.length ? "w-5 bg-white" : "w-2 bg-white/40"
                    }`}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // 3. Bento Grid Showcase Hero
  if (heroId === "hero-bento-grid") {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            className="md:col-span-2 p-8 sm:p-12 rounded-3xl text-white flex flex-col justify-between min-h-[360px] relative overflow-hidden shadow-xl"
            style={{ background: "linear-gradient(135deg, #18181b 0%, #09090b 100%)" }}
          >
            {bannerUrl && (
              <img
                src={bannerUrl}
                alt={storeName}
                className="absolute inset-0 w-full h-full object-cover opacity-20 filter contrast-125"
              />
            )}
            <div className="relative z-10 space-y-3 max-w-lg">
              <span
                className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-white border border-white/20"
                style={{ backgroundColor: primaryColor }}
              >
                ★ {badgeText}
              </span>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
                {storeName}
              </h2>
              <p className="text-zinc-300 text-sm leading-relaxed">{description}</p>
            </div>

            <div className="relative z-10 pt-6 flex flex-wrap items-center gap-3">
              {hasWhatsApp && (
                <a
                  href={whatsappUrl}
                  target={isPreview ? "_self" : "_blank"}
                  rel="noopener noreferrer"
                  onClick={handleWaClick}
                  className="px-5 py-2.5 rounded-xl text-white font-bold text-xs shadow-md flex items-center gap-1.5"
                  style={{ backgroundColor: primaryColor }}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{ctaLabel}</span>
                </a>
              )}
              <button
                type="button"
                onClick={scrollToMenu}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors"
              >
                {activeProducts.length} Live Products &rarr;
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-6 rounded-3xl bg-purple-50/90 border border-purple-200/90 flex flex-col justify-between min-h-[172px]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
                  CRAFT PHILOSOPHY
                </span>
                <h4 className="text-xl font-extrabold text-purple-950 mt-1">Small-Batch Care</h4>
                <p className="text-xs text-purple-800/80 mt-1">
                  Handcrafted in limited batches directly by {storeName}.
                </p>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-bold text-purple-900 mt-2">
                <Check className="w-3.5 h-3.5 text-purple-600" />
                <span>Verified Maker Store</span>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-emerald-50/90 border border-emerald-200/90 flex flex-col justify-between min-h-[172px]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  EXPRESS DISPATCH
                </span>
                <h4 className="text-xl font-extrabold text-emerald-950 mt-1">Free Delivery ₹1,000+</h4>
                <p className="text-xs text-emerald-800/80 mt-1">
                  Zero platform middleman fees — direct UPI &amp; WhatsApp confirmation.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-900 mt-2">
                <Truck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Safe Artisanal Packaging</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 4. Split Image / Diagonal Split / 3D Perspective / Artisan Story Heroes
  if (
    heroId === "hero-split-showcase" ||
    heroId === "hero-diagonal-split" ||
    heroId === "hero-3d-perspective" ||
    heroId === "hero-artisan-story"
  ) {
    const is3d = heroId === "hero-3d-perspective";
    const isStory = heroId === "hero-artisan-story";

    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="space-y-5">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <Sparkles className="w-3 h-3" />
              <span>{isStory ? "Maker Story" : badgeText}</span>
            </span>
            <h1
              className={`text-4xl sm:text-5xl font-black text-zinc-950 tracking-tight leading-tight ${
                isStory ? "font-serif italic font-bold" : ""
              }`}
            >
              {storeName}
            </h1>
            <p className="text-zinc-600 text-sm sm:text-base leading-relaxed">{description}</p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {hasWhatsApp && (
                <a
                  href={whatsappUrl}
                  target={isPreview ? "_self" : "_blank"}
                  rel="noopener noreferrer"
                  onClick={handleWaClick}
                  className="px-6 py-3 rounded-2xl text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-2"
                  style={{ backgroundColor: primaryColor }}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{ctaLabel}</span>
                </a>
              )}
              <button
                type="button"
                onClick={scrollToMenu}
                className="px-5 py-3 rounded-2xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-semibold text-xs sm:text-sm transition-colors"
              >
                View Menu ({activeProducts.length})
              </button>
            </div>
          </div>

          <div
            className={`relative rounded-3xl overflow-hidden aspect-[4/3] shadow-2xl border border-zinc-200/80 group transition-transform duration-500 ${
              is3d ? "md:hover:[transform:perspective(1000px)_rotateY(-6deg)_rotateX(3deg)]" : ""
            }`}
          >
            <img
              src={featured?.image_url || bannerUrl}
              alt={storeName}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 p-3.5 rounded-2xl bg-white/95 backdrop-blur-md border border-white/60 shadow-lg flex items-center justify-between text-xs gap-2">
              <div className="min-w-0">
                <span className="font-bold text-zinc-900 block truncate">
                  {featured ? featured.name : `Crafted by ${storeName}`}
                </span>
                <span className="text-zinc-500 text-[11px]">
                  {featured ? `${formatINR(featured.price)} • Fresh batch` : "Made fresh to order"}
                </span>
              </div>
              {featured && onAddToCart && !featured.is_sold_out ? (
                <button
                  type="button"
                  onClick={(e) => onAddToCart(featured.id, e)}
                  className="px-3 py-1.5 rounded-xl text-white font-bold text-[11px] shrink-0"
                  style={{ backgroundColor: primaryColor }}
                >
                  + Add
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] shrink-0">
                  ● Open Now
                </span>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 5. Fullbleed Glass / Parallax / Cinematic Heroes
  if (
    heroId === "hero-cinematic-video" ||
    heroId === "hero-glassmorphic-frost" ||
    heroId === "hero-fullbleed-parallax"
  ) {
    return (
      <section className="relative overflow-hidden rounded-3xl my-4 mx-4 sm:mx-6 min-h-[380px] flex items-center justify-center shadow-xl border border-zinc-200/70">
        <img
          src={bannerUrl}
          alt={storeName}
          className="absolute inset-0 w-full h-full object-cover scale-105"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}CC 0%, rgba(12,12,18,0.78) 100%)`,
          }}
        />
        <div className="relative z-10 max-w-2xl mx-4 my-10 p-7 sm:p-10 rounded-3xl bg-white/15 backdrop-blur-xl border border-white/25 text-center text-white space-y-5 shadow-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{badgeText}</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            {storeName}
          </h1>
          <p className="text-white/90 text-sm sm:text-base leading-relaxed">{description}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {hasWhatsApp && (
              <a
                href={whatsappUrl}
                target={isPreview ? "_self" : "_blank"}
                rel="noopener noreferrer"
                onClick={handleWaClick}
                className="px-6 py-3 rounded-2xl bg-white text-zinc-950 font-bold text-sm shadow-lg flex items-center gap-2 hover:bg-zinc-100"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>{ctaLabel}</span>
              </a>
            )}
            <button
              type="button"
              onClick={scrollToMenu}
              className="px-6 py-3 rounded-2xl bg-black/30 hover:bg-black/45 border border-white/30 text-white font-semibold text-sm transition-colors"
            >
              Shop Collection &darr;
            </button>
          </div>
        </div>
      </section>
    );
  }

  // 6. Fast Commerce / Interactive Tagline / Centered Luxury / Retro / Organic / Floating / Minimal / Badge Counter / Seasonal
  const dynamicTaglines = ["Freshly Handcrafted", "Small-Batch Quality", "Direct UPI & WhatsApp"];
  const isCenteredLuxury = heroId === "hero-centered-luxury" || heroId === "hero-retro-ribbon";
  const isOrganic = heroId === "hero-organic-flow" || heroId === "hero-seasonal-special";

  return (
    <section
      className={`relative overflow-hidden py-14 sm:py-20 px-6 rounded-3xl my-4 mx-4 sm:mx-6 border shadow-sm ${
        isCenteredLuxury
          ? "bg-[#FAF6F0] border-amber-200/80 text-zinc-950"
          : isOrganic
          ? "bg-gradient-to-br from-purple-50 via-white to-amber-50 border-purple-200/70 text-zinc-950"
          : "bg-white border-zinc-200 text-zinc-950"
      }`}
    >
      <div className="relative z-10 max-w-4xl mx-auto text-center space-y-5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold text-white shadow-xs"
            style={{ backgroundColor: primaryColor }}
          >
            {heroId === "hero-badge-counter" ? (
              <Award className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {heroId === "hero-interactive-tagline"
                ? dynamicTaglines[taglineIdx]
                : heroId === "hero-badge-counter"
                ? `${activeProducts.length}+ Live Creations Ready`
                : badgeText}
            </span>
          </span>

          {(heroId === "hero-floating-badges" || heroId === "hero-seasonal-special") && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              <span>4.9★ Rated Maker</span>
            </span>
          )}
        </div>

        <h1
          className={`text-3xl sm:text-5xl md:text-6xl tracking-tight leading-tight ${
            isCenteredLuxury ? "font-serif italic font-semibold" : "font-black"
          }`}
        >
          {storeName}
        </h1>

        <p className="text-zinc-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          {description}
        </p>

        {heroId === "hero-fast-commerce" && (
          <div className="max-w-md mx-auto pt-1">
            <button
              type="button"
              onClick={scrollToMenu}
              className="w-full px-4 py-3 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-300 text-xs text-zinc-500 flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <Search className="w-4 h-4 text-zinc-400" />
                <span>Jump to menu ({activeProducts.length} items)...</span>
              </span>
              <ArrowRight className="w-4 h-4 text-zinc-600" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={scrollToMenu}
            className="px-6 py-3 rounded-2xl text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-2 hover:opacity-95 transition-all"
            style={{ backgroundColor: primaryColor }}
          >
            <span>Browse Storefront</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {hasWhatsApp && (
            <a
              href={whatsappUrl}
              target={isPreview ? "_self" : "_blank"}
              rel="noopener noreferrer"
              onClick={handleWaClick}
              className="px-6 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>{ctaLabel}</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

