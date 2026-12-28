import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database";

let adminClient: SupabaseClient<Database> | null = null;

function getAdminConfig(): { url: string; serviceRoleKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) return null;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
  } catch {
    return null;
  }

  return { url, serviceRoleKey };
}

/**
 * True when the Supabase URL and the server-only service-role key are set.
 */
export function isSupabaseAdminConfigured(): boolean {
  return getAdminConfig() !== null;
}

/**
 * Server-only Supabase client that uses the service-role key and bypasses RLS.
 *
 * Use it only in trusted server code: route handlers, server actions, import
 * jobs, and scripts. Never import it in Client Components. Never send the
 * service-role key to the browser.
 *
 * Returns null until the Supabase URL and service-role key are set.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> | null {
  if (typeof window !== "undefined") {
    throw new Error("createSupabaseAdminClient is server-only and cannot run in the browser.");
  }

  const config = getAdminConfig();
  if (!config) return null;

  if (!adminClient) {
    adminClient = createClient<Database>(config.url, config.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  return adminClient;
}
