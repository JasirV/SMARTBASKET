import { NextResponse } from "next/server";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Simple health endpoint. It reports that the app is up and whether Supabase
 * environment variables are present. It does not expose any secret values.
 * Always dynamic and never cached, so container health checks see live state.
 */
export async function GET() {
  await connection();

  return NextResponse.json(
    {
      status: "ok",
      service: "smartbasket-uae",
      supabase: isSupabaseConfigured() ? "configured" : "not_configured",
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
