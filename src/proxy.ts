import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import {
  AUTH_COOKIE_OPTIONS,
  getSupabaseConfig,
} from "./lib/supabase/config";

const intlMiddleware = createMiddleware(routing);

/**
 * Runs the locale proxy, then refreshes the Supabase auth session cookies.
 * The refresh uses getUser(), which checks the token with Supabase Auth.
 * API routes handle their own session check (the matcher below skips /api).
 */
export default async function proxy(request: NextRequest) {
  const response = intlMiddleware(request);
  const config = getSupabaseConfig();

  if (!config) return response;

  const supabase = createServerClient(config.url, config.anonKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Validate the session and refresh it when needed. Never trust the cookie alone.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  // Match all pathnames except API routes, Next.js internals, and files with an extension.
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
