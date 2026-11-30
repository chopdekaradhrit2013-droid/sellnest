export interface PromoValidationResult {
  valid: boolean;
  code?: string;
  discount: number;
  description?: string;
  error?: string;
}

export function validateAndComputePromo(
  rawCode: string | null | undefined,
  subtotal: number
): PromoValidationResult {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, discount: 0 };
  }

  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  if (safeSubtotal <= 0) {
    return { valid: false, discount: 0, error: "Add items before applying a promo code." };
  }

  if (code === "WELCOME10") {
    const discount = Math.min(Math.round(safeSubtotal * 0.1), 150);
    return {
      valid: true,
      code: "WELCOME10",
      discount,
      description: "10% Welcome Discount applied",
    };
  }

  if (code === "FESTIVE50") {
    if (safeSubtotal < 350) {
      return {
        valid: false,
        discount: 0,
        error: "FESTIVE50 requires a minimum order of ₹350.",
      };
    }
    return {
      valid: true,
      code: "FESTIVE50",
      discount: 50,
      description: "Flat ₹50 Festive discount",
    };
  }

  if (code === "FIRSTORDER") {
    const discount = Math.min(Math.round(safeSubtotal * 0.15), 200);
    return {
      valid: true,
      code: "FIRSTORDER",
      discount,
      description: "15% First Order discount",
    };
  }

  return {
    valid: false,
    discount: 0,
    error: "Invalid promo code. Try WELCOME10 or FESTIVE50.",
  };
}

