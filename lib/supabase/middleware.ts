import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "./config";
import { isAuthorizedAdmin } from "@/lib/paymentConfig";

async function verifySignedAdminCookieEdge(cookieVal?: string): Promise<boolean> {
  if (!cookieVal || !cookieVal.includes(".")) return false;
  const secret =
    process.env.ADMIN_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    (process.env.NODE_ENV !== "production" ? "sellnest-dev-only-signing-secret" : "");
  if (!secret) return false;

  try {
    const parts = cookieVal.split(".");
    if (parts.length !== 2) return false;
    const [payloadB64, signatureB64] = parts;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
    const expectedB64Url = btoa(String.fromCharCode(...Array.from(new Uint8Array(sigBuffer))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    if (signatureB64.length !== expectedB64Url.length) return false;
    let diff = 0;
    for (let i = 0; i < signatureB64.length; i++) {
      diff |= signatureB64.charCodeAt(i) ^ expectedB64Url.charCodeAt(i);
    }
    if (diff !== 0) return false;

    const base64 = payloadB64.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const decoded = JSON.parse(atob(padded));
    return Boolean(
      decoded &&
        typeof decoded.email === "string" &&
        isAuthorizedAdmin(decoded.email) &&
        typeof decoded.exp === "number" &&
        decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // If Supabase credentials are not configured, allow public navigation without breaking
  if (!isSupabaseConfigured()) {
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        request.cookies.set({
          name,
          value,
          ...options,
        });
        const existingCookies = response.cookies.getAll();
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        for (const c of existingCookies) {
          response.cookies.set(c);
        }
        response.cookies.set({
          name,
          value,
          ...options,
        });
      },
      remove(name: string, options: CookieOptions) {
        request.cookies.set({
          name,
          value: "",
          ...options,
        });
        const existingCookies = response.cookies.getAll();
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        for (const c of existingCookies) {
          response.cookies.set(c);
        }
        response.cookies.set({
          name,
          value: "",
          ...options,
        });
      },
    },
  });

  // Refreshes the session if expired
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const isProtectedPath = pathname.startsWith("/dashboard") || pathname.startsWith("/account");
  const isAdminPath = pathname.startsWith("/admin");
  const isAuthPath =
    pathname === "/login" ||
    pathname === "/signin" ||
    pathname === "/signup" ||
    pathname === "/register";

  // Admin access protection: Reject ordinary authenticated sellers trying to access /admin
  if (isAdminPath) {
    const adminCookie = request.cookies.get("sellnest_admin_session")?.value;
    const hasValidAdminCookie = await verifySignedAdminCookieEdge(adminCookie);
    const isExplicitAdmin = Boolean(user?.email && isAuthorizedAdmin(user.email));

    if (user && !isExplicitAdmin && !hasValidAdminCookie) {
      const redirectUrl = new URL("/dashboard", request.url);
      redirectUrl.searchParams.set("error", "admin_unauthorized");
      return NextResponse.redirect(redirectUrl);
    }
  }

  // 1. Unauthenticated users trying to access protected paths
  if (isProtectedPath && !user) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // 2. Authenticated users trying to visit /login or /signup
  if (isAuthPath && user) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}
