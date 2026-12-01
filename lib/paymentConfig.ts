/**
 * SellNest Manual Payment Configuration
 * Centralized, configurable settings for manual payment verification workflow.
 * Do not hardcode account details elsewhere in the application.
 */

export interface PaymentConfig {
  paymentMethod: string;
  upiId: string;
  payeeName: string;
  upiQrCodeUrl?: string;
  paymentInstructions: string[];
  supportEmail: string;
  processingPromiseHours: number;
  adminEmails: string[];
}

export const PAYMENT_CONFIG: PaymentConfig = {
  // Configurable payment method label (UPI-only)
  paymentMethod: process.env.NEXT_PUBLIC_PAYMENT_METHOD || "UPI Payment",

  // Official SellNest UPI Wallet ID
  upiId: process.env.NEXT_PUBLIC_PAYMENT_UPI_ID || "chopdekaradhrit@fam",

  // Payee display name shown in UPI apps
  payeeName:
    process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_NAME ||
    process.env.PAYMENT_ACCOUNT_NAME ||
    "SellNest",

  // Step-by-step UPI payment instructions
  paymentInstructions: [
    "Open any UPI app (Google Pay, PhonePe, Paytm, FamPay, BHIM, CRED) or tap the 1-Click UPI button.",
    "Send the exact plan amount to the official SellNest UPI ID (chopdekaradhrit@fam).",
    "Copy or screenshot the 12-digit UPI Transaction ID / UTR from your payment confirmation screen.",
    "Enter your UTR / Transaction Reference and payment date in the verification form below.",
    "Attach an optional payment screenshot to accelerate manual verification.",
    "Our admin team will verify your UPI transaction and activate your plan within 24 hours.",
  ],

  // Configurable support contact
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "chopdekaradhrit2013@gmail.com",

  // Turnaround promise
  processingPromiseHours: 24,

  // Authorized Admin emails (Supports both owner addresses)
  adminEmails: [
    "chopdekaradhrit2013@gmail.com",
    "adhritchopdekar2013@gmail.com",
    (process.env.ADMIN_EMAIL || "").toLowerCase(),
    (process.env.NEXT_PUBLIC_ADMIN_EMAIL || "").toLowerCase(),
  ].filter(Boolean),
};

/**
 * Check if an email address belongs to an authorized administrator
 */
export function isAuthorizedAdmin(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return PAYMENT_CONFIG.adminEmails.some((adminEmail) => adminEmail.toLowerCase().trim() === clean);
}

/**
 * Generate standard UPI payment deep-link URI (NPCI standard).
 * Format: upi://pay?pa=<vpa>&pn=<name>&am=<amount>&cu=INR&tn=<note>
 */
export function getUpiPaymentUri(
  amount: number,
  planName: string,
  customNote?: string,
  customUpiId?: string,
  customPayeeName?: string
): string {
  const pa = (customUpiId || PAYMENT_CONFIG.upiId || "chopdekaradhrit@fam").trim();
  const pn = (customPayeeName || PAYMENT_CONFIG.payeeName || "SellNest").trim();
  const tn = customNote || `SellNest ${planName} Plan`;
  const safeAmount = typeof amount === "number" && Number.isFinite(amount) && amount > 0 ? amount : 0;
  const formattedAmount = Number.isInteger(safeAmount) ? safeAmount.toString() : safeAmount.toFixed(2);
  const amParam = safeAmount > 0 ? `&am=${formattedAmount}` : "";

  return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}${amParam}&cu=INR&tn=${encodeURIComponent(tn)}`;
}

/**
 * High-resolution dynamic QR code image URL for a specific plan amount and name.
 * Encodes the standard UPI URI so any UPI scanner reads payee, exact amount, and note.
 */
export function getUpiQrCodeUrl(amount: number, planName: string, size = 260): string {
  const uri = getUpiPaymentUri(amount, planName);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encodeURIComponent(uri)}`;
}

/**
 * Fallback dynamic QR code image URL (QuickChart) in case primary CDN is blocked
 */
export function getFallbackUpiQrCodeUrl(amount: number, planName: string, size = 260): string {
  const uri = getUpiPaymentUri(amount, planName);
  return `https://quickchart.io/qr?size=${size}&margin=2&text=${encodeURIComponent(uri)}`;
}


