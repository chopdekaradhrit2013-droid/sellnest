import { ProductVariant } from "./types";

export interface ProductOptionTemplateItem {
  name: string;
  description: string;
  /** Multiplier relative to product base price (used when price is > 0), or fallbackPrice if base price is empty */
  multiplier: number;
  fallbackPrice: number;
}

export interface ProductOptionTemplate {
  id: string;
  label: string;
  shortLabel: string;
  groupLabel: string;
  hint: string;
  items: ProductOptionTemplateItem[];
}

export const PRODUCT_OPTION_TEMPLATES: ProductOptionTemplate[] = [
  {
    id: "cake-sizes",
    label: "Cake Sizes (Small / Regular / Large)",
    shortLabel: "🎂 Cake Sizes",
    groupLabel: "Select Size & Weight",
    hint: "Small (500g), Regular (1kg), Large (1.5kg) with serving descriptions",
    items: [
      {
        name: "Small",
        description: "500g • Serves 4–5",
        multiplier: 1,
        fallbackPrice: 499,
      },
      {
        name: "Regular",
        description: "1 kg • Serves 8–10",
        multiplier: 1.85,
        fallbackPrice: 899,
      },
      {
        name: "Large",
        description: "1.5 kg • Celebration 12–15 servings",
        multiplier: 2.6,
        fallbackPrice: 1299,
      },
    ],
  },
  {
    id: "bakery-weights",
    label: "Bakery Weights (250g / 500g / 1 kg)",
    shortLabel: "⚖️ Weights",
    groupLabel: "Select Weight",
    hint: "Ideal for cookies, brownies, granola, coffee & spices",
    items: [
      {
        name: "250g",
        description: "Taster pack • Serves 2",
        multiplier: 0.55,
        fallbackPrice: 299,
      },
      {
        name: "500g",
        description: "Standard pack • Serves 4–5",
        multiplier: 1,
        fallbackPrice: 549,
      },
      {
        name: "1 kg",
        description: "Family value pack • Serves 8–10",
        multiplier: 1.85,
        fallbackPrice: 999,
      },
    ],
  },
  {
    id: "clothing-sizes",
    label: "Clothing / Apparel (XS – XXL)",
    shortLabel: "👕 Clothing (XS–XXL)",
    groupLabel: "Select Apparel Size",
    hint: "Standard XS, S, M, L, XL, XXL sizes with chest/fit guide",
    items: [
      { name: "XS", description: "Chest 34–36\" • Slim fit", multiplier: 1, fallbackPrice: 799 },
      { name: "S", description: "Chest 36–38\" • Regular fit", multiplier: 1, fallbackPrice: 799 },
      { name: "M", description: "Chest 38–40\" • Regular fit", multiplier: 1, fallbackPrice: 799 },
      { name: "L", description: "Chest 40–42\" • Comfort fit", multiplier: 1, fallbackPrice: 799 },
      { name: "XL", description: "Chest 42–44\" • Relaxed fit", multiplier: 1, fallbackPrice: 799 },
      { name: "XXL", description: "Chest 44–46\" • Relaxed fit", multiplier: 1, fallbackPrice: 799 },
    ],
  },
  {
    id: "gift-boxes",
    label: "Gift Boxes & Hampers",
    shortLabel: "🎁 Gift Boxes",
    groupLabel: "Select Box Size",
    hint: "Mini, Classic & Grand hampers with piece counts",
    items: [
      {
        name: "Mini Box",
        description: "4 curated pieces • Ribbon packed",
        multiplier: 1,
        fallbackPrice: 449,
      },
      {
        name: "Classic Box",
        description: "8 curated pieces • Gift card included",
        multiplier: 1.85,
        fallbackPrice: 849,
      },
      {
        name: "Grand Hamper",
        description: "12+ pieces • Signature keepsake box",
        multiplier: 2.7,
        fallbackPrice: 1299,
      },
    ],
  },
  {
    id: "candle-skincare",
    label: "Candles / Skincare (50ml – 200ml)",
    shortLabel: "🕯️ Jar & Volume",
    groupLabel: "Select Jar / Volume",
    hint: "Travel, Standard & Luxe sizes with burn/volume details",
    items: [
      {
        name: "Travel (50g / 50ml)",
        description: "20+ hr burn • Travel friendly",
        multiplier: 0.6,
        fallbackPrice: 349,
      },
      {
        name: "Standard (150g / 100ml)",
        description: "45+ hr burn • Everyday jar",
        multiplier: 1,
        fallbackPrice: 599,
      },
      {
        name: "Luxe (300g / 200ml)",
        description: "80+ hr burn • Double wick / Gift jar",
        multiplier: 1.75,
        fallbackPrice: 999,
      },
    ],
  },
  {
    id: "food-portions",
    label: "Portions / Drinks (Regular / Large / Pack)",
    shortLabel: "🥤 Portions",
    groupLabel: "Select Portion Size",
    hint: "Half, Full & Party serving options",
    items: [
      {
        name: "Regular",
        description: "250ml / Single serving",
        multiplier: 1,
        fallbackPrice: 249,
      },
      {
        name: "Large",
        description: "500ml / Extra generous portion",
        multiplier: 1.6,
        fallbackPrice: 399,
      },
      {
        name: "Party Pack",
        description: "1 Litre / Serves 4–5",
        multiplier: 2.8,
        fallbackPrice: 699,
      },
    ],
  },
];

function roundPrice(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 99;
  if (raw >= 200) {
    return Math.round(raw / 10) * 10;
  }
  return Math.round(raw);
}

export function buildVariantsFromTemplate(
  templateId: string,
  basePriceInput?: number
): { groupLabel: string; variants: ProductVariant[] } | null {
  const tpl = PRODUCT_OPTION_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return null;

  const hasValidBase = typeof basePriceInput === "number" && Number.isFinite(basePriceInput) && basePriceInput > 0;
  const seed = Date.now();

  const variants: ProductVariant[] = tpl.items.map((item, idx) => ({
    id: `var-${tpl.id}-${seed}-${idx}`,
    name: item.name,
    description: item.description,
    groupLabel: tpl.groupLabel,
    price: hasValidBase ? roundPrice(basePriceInput * item.multiplier) : item.fallbackPrice,
    in_stock: true,
  }));

  return { groupLabel: tpl.groupLabel, variants };
}

