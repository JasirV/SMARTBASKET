"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database";
import { getSupabaseConfig } from "./config";

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Browser-side Supabase client. Returns null until the public Supabase
 * environment variables are set. Uses the anon key with RLS enforced.
 */
export function createSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const config = getSupabaseConfig();
  if (!config) return null;

  if (!browserClient) {
    browserClient = createBrowserClient<Database>(config.url, config.anonKey);
  }

  return browserClient;
}
