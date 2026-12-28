export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

/**
 * Reads the public Supabase settings from the environment.
 * Returns null when they are missing or invalid, so the app can run
 * without a Supabase project during the foundation stage.
 */
export function getSupabaseConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) return null;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
  } catch {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

/**
 * Cookie settings for the Supabase auth session.
 * The session cookies are HttpOnly so browser scripts cannot read them.
 * Auth code runs only in server route handlers, Server Components, and the proxy.
 */
export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
