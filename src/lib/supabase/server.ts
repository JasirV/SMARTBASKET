import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "../../types/database";
import { AUTH_COOKIE_OPTIONS, getSupabaseConfig } from "./config";

/**
 * Server-side Supabase client bound to the request cookies.
 * Returns null until the public Supabase environment variables are set.
 * Uses the anon key with RLS enforced for the signed-in user.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient<Database> | null> {
  const config = getSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();

  return createServerClient<Database>(config.url, config.anonKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies. The auth proxy refreshes
          // sessions on the next request.
        }
      },
    },
  });
}
