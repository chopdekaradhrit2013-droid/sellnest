import crypto from "crypto";
import { NextRequest } from "next/server";
import { PAYMENT_CONFIG, isAuthorizedAdmin } from "./paymentConfig";
import { isSupabaseConfigured } from "./supabase/config";
import { createServerSupabaseClient } from "./supabase/server";

export const ADMIN_COOKIE_NAME = "sellnest_admin_session";

/**
 * Server-only accessor for admin secret key.
 * Never exposed via PAYMENT_CONFIG or bundled to client components.
 */
export function getAdminSecretKey(): string {
  return process.env.ADMIN_SECRET_KEY?.trim() || "";
}

function getSigningSecret(): string {
  const adminSecret = getAdminSecretKey();
  if (adminSecret) return adminSecret;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return process.env.SUPABASE_SERVICE_ROLE_KEY.trim();
  }
  if (process.env.NODE_ENV !== "production") {
    return "sellnest-dev-only-signing-secret";
  }
  return "";
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface AdminAuthResult {
  isAdmin: boolean;
  email?: string;
  userId?: string;
  error?: string;
}

/**
 * Server-side verification of administrator access.
 * NEVER trust frontend-only state or unsigned cookies.
 */
export async function verifyAdminAccess(
  request?: NextRequest | Request
): Promise<AdminAuthResult> {
  const adminSecret = getAdminSecretKey();

  // 1. Check Header-based Admin Key / Passkey
  if (request && adminSecret) {
    const headers = request.headers;
    const headerKey = headers.get("x-admin-key")?.trim();
    const headerEmail = headers.get("x-admin-email")?.toLowerCase().trim();
    const passkey = headers.get("x-admin-passkey")?.trim();

    if (headerKey && timingSafeEqualStrings(headerKey, adminSecret)) {
      if (headerEmail && !isAuthorizedAdmin(headerEmail)) {
        return {
          isAdmin: false,
          error: "Unauthorized administrator email.",
        };
      }
      return {
        isAdmin: true,
        email: headerEmail || PAYMENT_CONFIG.supportEmail,
        userId: "admin-super",
      };
    }

    if (
      headerEmail &&
      isAuthorizedAdmin(headerEmail) &&
      passkey &&
      timingSafeEqualStrings(passkey, adminSecret)
    ) {
      return {
        isAdmin: true,
        email: headerEmail,
        userId: "admin-" + headerEmail,
      };
    }
  }

  // 2. Check HMAC-SHA256 Signed HTTP-only Cookie-based Admin Session
  if (request && "cookies" in request) {
    const cookieVal = (request as NextRequest).cookies.get(ADMIN_COOKIE_NAME)?.value;
    const signingSecret = getSigningSecret();
    if (cookieVal && signingSecret && cookieVal.includes(".")) {
      try {
        const parts = cookieVal.split(".");
        if (parts.length === 2) {
          const [payloadB64, signatureB64] = parts;
          const expectedSig = crypto
            .createHmac("sha256", signingSecret)
            .update(payloadB64)
            .digest("base64url");

          if (timingSafeEqualStrings(signatureB64, expectedSig)) {
            const decoded = JSON.parse(
              Buffer.from(payloadB64, "base64url").toString("utf-8")
            );
            if (
              decoded &&
              typeof decoded.email === "string" &&
              isAuthorizedAdmin(decoded.email) &&
              typeof decoded.exp === "number" &&
              decoded.exp > Date.now()
            ) {
              return {
                isAdmin: true,
                email: decoded.email,
                userId: decoded.userId || "admin-session",
              };
            }
          }
        }
      } catch {
        // invalid cookie format
      }
    }
  }

  // 3. Check Supabase User Session if configured
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && user.email && isAuthorizedAdmin(user.email)) {
        return {
          isAdmin: true,
          email: user.email,
          userId: user.id,
        };
      }
    } catch {
      // Supabase error
    }
  }

  return {
    isAdmin: false,
    error: "Unauthorized. Administrator privileges required.",
  };
}

/**
 * Creates an HMAC-SHA256 signed admin session token
 */
export function createAdminSessionCookieValue(email: string): string {
  const signingSecret = getSigningSecret();
  if (!signingSecret) {
    throw new Error("Admin session signing key is not configured.");
  }
  const payload = {
    email,
    userId: "admin-" + Date.now(),
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const signatureB64 = crypto
    .createHmac("sha256", signingSecret)
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${signatureB64}`;
}
