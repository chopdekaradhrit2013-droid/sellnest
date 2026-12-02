"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { PLANS } from "@/lib/plans";
import { Pricing, PricingPlan } from "@/components/ui/pricing";

export function PricingSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const sellnestPlans: PricingPlan[] = [
    {
      name: PLANS.free.name,
      price: String(PLANS.free.priceMonthly),
      yearlyPrice: String(PLANS.free.priceYearly),
      period: "month",
      yearlyPeriod: "year",
      features: PLANS.free.features,
      description: PLANS.free.tagline,
      buttonText: "Create your free store",
      href: "/signup?plan=free",
      isPopular: false,
    },
    {
      name: PLANS.starter.name,
      price: String(PLANS.starter.priceMonthly),
      yearlyPrice: String(PLANS.starter.priceYearly),
      period: "month",
      yearlyPeriod: "year",
      features: PLANS.starter.features,
      description: PLANS.starter.tagline,
      buttonText: "Get started with Starter",
      href: "/signup?plan=starter",
      isPopular: true,
      badge: "Most Popular",
    },
    {
      name: PLANS.pro.name,
      price: String(PLANS.pro.priceMonthly),
      yearlyPrice: String(PLANS.pro.priceYearly),
      period: "month",
      yearlyPeriod: "year",
      features: PLANS.pro.features,
      description: PLANS.pro.tagline,
      buttonText: "Get started with Pro",
      href: "/signup?plan=pro",
      isPopular: false,
      badge: "Full Power",
    },
  ];

  const faqs = [
    {
      q: "Are there really zero transaction fees?",
      a: "Yes, exactly 0%. Unlike marketplaces or traditional platforms that take 2% to 15% cuts on every order, SellNest charges zero transaction commissions. You keep 100% of the money your customers pay you.",
    },
    {
      q: "How do I receive payments from customers?",
      a: "When a customer places an order via your SellNest store, the complete order summary is sent to your WhatsApp. You can share your direct UPI ID, Google Pay, PhonePe QR code, or payment details directly with your customer.",
    },
    {
      q: "Can I connect my own custom domain (like thebutterroom.in)?",
      a: "Yes! On our Pro plan, you can connect any domain you own (e.g., yourstore.com or yourstore.in) with free automatic SSL certificates configured in a few clicks.",
    },
    {
      q: "Do I need technical or coding knowledge?",
      a: "None at all. If you know how to use Instagram or WhatsApp, you can set up and run SellNest effortlessly in minutes.",
    },
    {
      q: "Can I change or cancel my plan anytime?",
      a: "Yes, you can upgrade, downgrade, or cancel your subscription at any time without long-term lock-ins or cancellation penalties.",
    },
  ];

  return (
    <section id="pricing" className="py-24 md:py-32 bg-[#F7F6F3] border-b border-stone-200/80 overflow-hidden">
      <Pricing
        plans={sellnestPlans}
        title="Keep 100% of your sales."
        highlightText="Zero commissions forever."
        description="Start for free and only upgrade when your business grows. No hidden fees or surprise cut-offs."
        badgeText="Honest & Predictable Pricing"
        currency="INR"
      />

      {/* Frequently Asked Questions Accordion */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <h3 className="text-2xl font-bold text-charcoal-900 tracking-tight">
            Frequently asked questions
          </h3>
          <p className="text-xs sm:text-sm text-charcoal-500 mt-1">
            Have questions about selling on SellNest? We&apos;re here to help.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={faq.q}
                className="bg-white rounded-2xl border border-stone-200/90 overflow-hidden shadow-subtle transition-all"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-base text-charcoal-900 hover:text-purple-900 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-stone-400 transition-transform duration-200 shrink-0 ${
                      isOpen ? "rotate-180 text-purple-700" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-0 text-xs sm:text-sm text-charcoal-600 leading-relaxed border-t border-stone-100 animate-in fade-in duration-150">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
