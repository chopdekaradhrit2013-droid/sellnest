"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import NumberFlow from "@number-flow/react";
import { Check, Sparkles, Star, ArrowRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

export interface PricingPlan {
  name: string;
  price: string;
  yearlyPrice: string;
  period: string;
  yearlyPeriod?: string;
  features: string[];
  description: string;
  buttonText: string;
  href: string;
  isPopular: boolean;
  badge?: string;
}

interface PricingProps {
  plans: PricingPlan[];
  title?: string;
  highlightText?: string;
  description?: string;
  badgeText?: string;
  currency?: "INR" | "USD";
}

export function Pricing({
  plans,
  title = "Keep 100% of your sales.",
  highlightText = "Zero commissions forever.",
  description = "Start for free and only upgrade when your business grows. No hidden fees or surprise cut-offs.",
  badgeText = "Honest & Predictable Pricing",
  currency = "INR",
}: PricingProps) {
  const [isMonthly, setIsMonthly] = useState(true);
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const switchRef = useRef<HTMLButtonElement>(null);

  const handleToggle = (checked: boolean) => {
    setIsMonthly(!checked);
    if (checked && switchRef.current) {
      const rect = switchRef.current.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;

      confetti({
        particleCount: 55,
        spread: 65,
        origin: {
          x: x / window.innerWidth,
          y: y / window.innerHeight,
        },
        colors: ["#7C3AED", "#4F46E5", "#F59E0B", "#10B981"],
        ticks: 200,
        gravity: 1.15,
        decay: 0.94,
        startVelocity: 30,
        shapes: ["circle"],
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl mx-auto text-center space-y-4 mb-10 md:mb-14">
        {badgeText && (
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-stone-200 text-xs font-semibold uppercase tracking-wider text-charcoal-700 shadow-subtle">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>{badgeText}</span>
          </div>
        )}

        <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-charcoal-950 tracking-tight leading-tight">
          {title}{" "}
          {highlightText && (
            <span className="font-serif italic font-normal text-purple-800 block sm:inline">
              {highlightText}
            </span>
          )}
        </h2>

        <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto leading-relaxed whitespace-pre-line">
          {description}
        </p>
      </div>

      {/* Annual / Monthly Switch with Confetti */}
      <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
        <span
          className={cn(
            "text-xs sm:text-sm font-semibold transition-colors",
            isMonthly ? "text-charcoal-950" : "text-muted-foreground"
          )}
        >
          Monthly billing
        </span>
        <Label htmlFor="sellnest-billing-switch" className="inline-flex items-center cursor-pointer">
          <Switch
            id="sellnest-billing-switch"
            ref={switchRef}
            checked={!isMonthly}
            onCheckedChange={handleToggle}
          />
        </Label>
        <span
          className={cn(
            "text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors",
            !isMonthly ? "text-charcoal-950" : "text-muted-foreground"
          )}
        >
          <span>Annual billing</span>
          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300">
            Save 17% (2 Mo Free)
          </span>
        </span>
      </div>

      {/* 3D Spring Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-4 items-stretch mb-20">
        {plans.map((plan, index) => {
          const activePrice = isMonthly ? Number(plan.price) : Number(plan.yearlyPrice);
          const monthlyEquivalent =
            !isMonthly && Number(plan.yearlyPrice) > 0
              ? Math.round(Number(plan.yearlyPrice) / 12)
              : null;

          return (
            <motion.div
              key={plan.name}
              initial={{ y: 40, opacity: 0.9 }}
              whileInView={
                isDesktop
                  ? {
                      y: plan.isPopular ? -18 : 0,
                      opacity: 1,
                      x: index === 2 ? -18 : index === 0 ? 18 : 0,
                      scale: index === 0 || index === 2 ? 0.95 : 1.0,
                    }
                  : { y: 0, opacity: 1 }
              }
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.9,
                type: "spring",
                stiffness: 110,
                damping: 24,
                delay: index * 0.08,
              }}
              className={cn(
                "rounded-3xl border p-7 sm:p-8 bg-white text-center flex flex-col justify-between relative transition-shadow duration-300",
                plan.isPopular
                  ? "border-primary border-2 shadow-purple-glow ring-4 ring-purple-100/80 z-10"
                  : "border-stone-200/90 shadow-card hover:shadow-card-hover z-0",
                !plan.isPopular && "md:mt-4"
              )}
            >
              {plan.isPopular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-purple-700 via-indigo-600 to-purple-800 py-1 px-3.5 rounded-full flex items-center gap-1 shadow-sm whitespace-nowrap">
                  <Star className="text-amber-300 h-3.5 w-3.5 fill-current" />
                  <span className="text-white text-[11px] font-bold uppercase tracking-wider">
                    {plan.badge || "Most Popular"}
                  </span>
                </div>
              )}

              <div className="flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold uppercase tracking-wider text-charcoal-800">
                    {plan.name}
                  </p>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    0% Fee
                  </span>
                </div>

                <div className="mt-5 flex items-baseline justify-center gap-x-1.5">
                  <span className="text-4xl sm:text-5xl font-black tracking-tight text-charcoal-950">
                    <NumberFlow
                      value={Number.isFinite(activePrice) ? activePrice : 0}
                      locales={currency === "INR" ? "en-IN" : "en-US"}
                      format={{
                        style: "currency",
                        currency,
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                      }}
                      transformTiming={{
                        duration: 500,
                        easing: "ease-out",
                      }}
                      willChange
                      className="tabular-nums"
                    />
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-muted-foreground">
                    / {isMonthly ? plan.period : plan.yearlyPeriod || "year"}
                  </span>
                </div>

                <p className="text-xs leading-5 text-muted-foreground mt-1 min-h-[20px]">
                  {activePrice === 0
                    ? "Free forever • No card needed"
                    : isMonthly
                    ? "Billed monthly via UPI"
                    : monthlyEquivalent
                    ? `₹${monthlyEquivalent}/mo equivalent • Billed annually`
                    : "Billed annually via UPI"}
                </p>

                <ul className="mt-6 space-y-2.5 flex-1">
                  {plan.features.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-charcoal-700">
                      <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-left leading-snug">{feature}</span>
                    </li>
                  ))}
                </ul>

                <hr className="w-full my-6 border-stone-100" />

                <Link
                  href={`${plan.href}${plan.href.includes("?") ? "&" : "?"}cycle=${isMonthly ? "monthly" : "yearly"}`}
                  className={cn(
                    buttonVariants({
                      variant: plan.isPopular ? "default" : "outline",
                    }),
                    "group relative w-full h-11 rounded-2xl gap-2 text-sm font-bold tracking-tight transition-all duration-200",
                    plan.isPopular
                      ? "bg-gradient-to-r from-purple-700 via-indigo-600 to-purple-800 hover:from-purple-800 hover:to-indigo-700 text-white shadow-purple-glow hover:shadow-purple-glow-lg border-0"
                      : "bg-charcoal-900 hover:bg-black text-white border-charcoal-900 hover:text-white"
                  )}
                >
                  <span>{plan.buttonText}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>

                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export default Pricing;

