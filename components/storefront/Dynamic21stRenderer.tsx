"use client";

import React from "react";
import { Store, Product } from "@/lib/types";
import { getWhatsAppUrl } from "@/lib/utils";
import { Hero21stVariants } from "./renderers/Hero21stVariants";
import { RenderInstalled21stSection } from "./renderers/Section21stVariants";

interface Dynamic21stRendererProps {
  heroId?: string;
  installedComponents?: string[];
  store: Partial<Store>;
  products?: Product[];
  primaryColor?: string;
  secondaryColor?: string;
  isPreview?: boolean;
  slot?: "hero" | "body" | "footer";
  cartItemCount?: number;
  cartSubtotal?: number;
  onAddToCart?: (productId: string, e?: React.MouseEvent) => void;
  onOpenCart?: () => void;
  onFilterDietary?: (egglessOnly: boolean) => void;
  onJumpToProducts?: () => void;
}

export default function Dynamic21stRenderer({
  heroId = "default",
  installedComponents = [],
  store,
  products = [],
  primaryColor = "#7C3AED",
  secondaryColor = "#4F46E5",
  isPreview = false,
  slot,
  cartItemCount = 0,
  cartSubtotal = 0,
  onAddToCart,
  onOpenCart,
  onFilterDietary,
  onJumpToProducts,
}: Dynamic21stRendererProps) {
  const hasWhatsApp = Boolean(store.whatsapp_number);
  const whatsappUrl =
    hasWhatsApp && !isPreview ? getWhatsAppUrl(store.whatsapp_number) : "#";
  const componentConfigs = store.social_links?.component_configs || {};

  const showHero =
    (!slot || slot === "hero") && heroId && heroId !== "default" && heroId !== "none";
  const showBody = !slot || slot === "body";
  const showFooter = !slot || slot === "footer";

  const bodyComponents = showBody
    ? installedComponents.filter((id) => !id.startsWith("footer-") && !id.startsWith("hero-"))
    : [];

  const footerComponents = showFooter
    ? installedComponents.filter((id) => id.startsWith("footer-"))
    : [];

  return (
    <div className="w-full">
      {showHero && (
        <Hero21stVariants
          heroId={heroId}
          store={store}
          products={products}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          whatsappUrl={whatsappUrl}
          hasWhatsApp={hasWhatsApp}
          isPreview={isPreview}
          config={componentConfigs[heroId]}
          onAddToCart={onAddToCart}
          onJumpToProducts={onJumpToProducts}
        />
      )}

      {bodyComponents.map((compId) => (
        <RenderInstalled21stSection
          key={`body-${compId}`}
          ctx={{
            componentId: compId,
            store,
            products,
            primaryColor,
            secondaryColor,
            whatsappUrl,
            hasWhatsApp,
            isPreview,
            cartItemCount,
            cartSubtotal,
            config: componentConfigs[compId],
            onAddToCart,
            onOpenCart,
            onFilterDietary,
            onJumpToProducts,
          }}
        />
      ))}

      {footerComponents.map((compId) => (
        <RenderInstalled21stSection
          key={`footer-${compId}`}
          ctx={{
            componentId: compId,
            store,
            products,
            primaryColor,
            secondaryColor,
            whatsappUrl,
            hasWhatsApp,
            isPreview,
            cartItemCount,
            cartSubtotal,
            config: componentConfigs[compId],
            onAddToCart,
            onOpenCart,
            onFilterDietary,
            onJumpToProducts,
          }}
        />
      ))}
    </div>
  );
}
