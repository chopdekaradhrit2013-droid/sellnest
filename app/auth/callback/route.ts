import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { notifyNewSellerRegistered } from "@/lib/notificationService";
import { sanitizeRedirectPath } from "@/lib/supabase/config";

function resolveSafeOrigin(request: NextRequest, requestUrl: URL): string {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";

  if (forwardedHost) {
    // Only trust forwardedHost if it matches requestUrl.host or configured site host
    let allowedHosts = new Set<string>([requestUrl.host]);
    if (configuredSiteUrl) {
      try {
        allowedHosts.add(new URL(configuredSiteUrl).host);
      } catch {
        // ignore invalid site url
      }
    }
    if (allowedHosts.has(forwardedHost)) {
      return `${forwardedProto}://${forwardedHost}`;
    }
  }

  return requestUrl.origin;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = sanitizeRedirectPath(requestUrl.searchParams.get("next"), "/dashboard");
  const authType = requestUrl.searchParams.get("type");
  const baseOrigin = resolveSafeOrigin(request, requestUrl);

  if (code) {
    const cookieStore = cookies();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      "";

    if (url && anonKey) {
      const supabase = createServerClient(url, anonKey, {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
          set(name: string, value: string, options: CookieOptions) {
            cookieStore.set({ name, value, ...options });
          },
          remove(name: string, options: CookieOptions) {
            cookieStore.set({ name, value: "", ...options, maxAge: 0 });
          },
        },
      });

      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data?.user) {
        const isRecovery = authType === "recovery" || next.startsWith("/reset-password");
        const createdAtMs = data.user.created_at ? new Date(data.user.created_at).getTime() : 0;
        const isNewlyCreated = createdAtMs > 0 && Date.now() - createdAtMs < 24 * 60 * 60 * 1000;

        if (!isRecovery && isNewlyCreated) {
          try {
            const user = data.user;
            const fullName = user.user_metadata?.full_name || "New Seller";
            const username = user.user_metadata?.username || "mystore";
            await notifyNewSellerRegistered({
              sellerName: fullName,
              sellerEmail: user.email || "",
              username,
              storeName: fullName,
              sellerId: user.id,
            });
          } catch (e) {
            console.warn("Welcome notification warning:", e);
          }
        }
        return NextResponse.redirect(new URL(next, baseOrigin));
      }
    }
  }

  const loginUrl = new URL("/login", baseOrigin);
  loginUrl.searchParams.set("error", "Verification link has expired or is invalid. Please try again.");
  return NextResponse.redirect(loginUrl);
}
