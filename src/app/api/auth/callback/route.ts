import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Handles the email confirmation link from Supabase Auth.
 * Exchanges the one-time code for a session in HttpOnly cookies.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeRedirectPath(url.searchParams.get("next"), "/");

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/en", url.origin));
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  return NextResponse.redirect(new URL("/en/login?error=callback", url.origin));
}
