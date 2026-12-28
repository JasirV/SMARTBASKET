import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { getSiteUrl } from "@/lib/site";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import {
  isStaffUser,
  type PermissionCode,
} from "./permissions";
import {
  getAuthContext,
  loadAuthUser,
  userHasPermission,
  type AuthUser,
} from "./server";

const NO_STORE = { "Cache-Control": "no-store" };

/** JSON error response with a stable machine code for the UI. */
export function apiError(
  status: number,
  error: string,
  message: string,
): NextResponse {
  return NextResponse.json(
    { ok: false, error, message },
    { status, headers: NO_STORE },
  );
}

export function apiOk(
  data: Record<string, unknown> = {},
  status = 200,
): NextResponse {
  return NextResponse.json(
    { ok: true, ...data },
    { status, headers: NO_STORE },
  );
}

export function apiRateLimited(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: "rate_limited",
      message: "Too many attempts. Try again later.",
    },
    {
      status: 429,
      headers: { ...NO_STORE, "Retry-After": String(retryAfterSeconds) },
    },
  );
}

/**
 * Maps a Supabase/Postgres error to a safe API response. Raw database
 * messages (constraints, columns, SQL text) are never sent to the client.
 */
export function dbErrorToResponse(
  error: { code?: string | null; message?: string | null } | null,
): NextResponse {
  const pgCode = error?.code ?? "";

  if (pgCode === "23505") {
    return apiError(409, "conflict", "A record with this value already exists.");
  }
  if (pgCode === "23503") {
    return apiError(400, "invalid_input", "A linked record was not found.");
  }
  if (
    pgCode === "23502" ||
    pgCode === "23514" ||
    pgCode === "22001" ||
    pgCode === "22003" ||
    pgCode === "22P02"
  ) {
    return apiError(400, "invalid_input", "The request contains invalid values.");
  }
  if (pgCode === "42501") {
    return apiError(403, "forbidden", "You do not have permission for this action.");
  }
  if (pgCode === "P0002" || pgCode === "PGRST116") {
    return apiError(404, "not_found", "The record was not found.");
  }
  return apiError(500, "server_error", "The request could not be completed.");
}

/**
 * Basic cross-site request check for state-changing API routes.
 * Browsers send Origin and Sec-Fetch-Site on cross-site requests.
 * SameSite=Lax auth cookies add a second layer of protection.
 */
export function isSameOrigin(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const originHost = new URL(origin).host;
    const requestHost = new URL(request.url).host;
    if (originHost === requestHost) return true;
    return originHost === new URL(getSiteUrl()).host;
  } catch {
    return false;
  }
}

export function requireSameOrigin(request: Request): NextResponse | null {
  if (isSameOrigin(request)) return null;
  return apiError(403, "same_origin_required", "Request origin is not allowed.");
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export interface ApiSession {
  supabase: SupabaseClient<Database>;
  user: AuthUser;
}

export type ApiAuthResult =
  | { ok: true; session: ApiSession }
  | { ok: false; response: NextResponse };

/**
 * Authenticates an API request from the session cookies and loads the
 * server-side role and permission set.
 */
export async function authenticateApi(): Promise<ApiAuthResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: apiError(
        503,
        "auth_not_configured",
        "Authentication is not configured.",
      ),
    };
  }

  const user = await loadAuthUser(supabase);

  if (!user) {
    return {
      ok: false,
      response: apiError(401, "unauthenticated", "Sign in to continue."),
    };
  }

  if (!user.isActive) {
    return {
      ok: false,
      response: apiError(403, "account_inactive", "This account is inactive."),
    };
  }

  return { ok: true, session: { supabase, user } };
}

/**
 * Requires a signed-in active user with the given permission.
 * The permission comes from the database, never from the request body.
 */
export async function requireApiPermission(
  permission: PermissionCode,
): Promise<ApiAuthResult> {
  const auth = await authenticateApi();
  if (!auth.ok) return auth;

  const { user } = auth.session;

  if (
    !isStaffUser(user.roles, user.permissions) ||
    !userHasPermission(user, permission)
  ) {
    return {
      ok: false,
      response: apiError(
        403,
        "forbidden",
        "You do not have permission for this action.",
      ),
    };
  }

  return auth;
}

/** Maps Postgres RPC errors to safe API responses. */
export function rpcErrorToResponse(
  error: { code?: string | null; message?: string | null } | null,
): NextResponse {
  const pgCode = error?.code ?? "";
  const message = error?.message ?? "";

  if (pgCode === "P0002") {
    return apiError(404, "not_found", "The record was not found.");
  }
  if (message.includes("own roles")) {
    return apiError(403, "own_roles", "You cannot change your own roles.");
  }
  if (message.includes("own active status")) {
    return apiError(
      403,
      "own_status",
      "You cannot change your own active status.",
    );
  }
  if (message.includes("last Super Admin")) {
    return apiError(
      409,
      "last_super_admin",
      "The last active Super Admin cannot lose access.",
    );
  }
  if (message.includes("Super Admin")) {
    return apiError(
      403,
      "super_admin_only",
      "Only a Super Admin can do this.",
    );
  }
  if (message.includes("permissions you do not hold")) {
    return apiError(
      403,
      "insufficient_permissions",
      "You cannot grant or change permissions you do not hold.",
    );
  }
  if (pgCode === "22023") {
    return apiError(400, "invalid_input", "The request contains invalid values.");
  }
  if (pgCode === "42501") {
    return apiError(
      403,
      "forbidden",
      "You do not have permission for this action.",
    );
  }

  return apiError(500, "server_error", "The request could not be completed.");
}

/**
 * Page-level guard for protected admin pages. Redirects unauthenticated
 * users to the admin login page and users without the permission to overview.
 */
export async function requirePermissionPage(
  locale: string,
  permission: PermissionCode,
): Promise<AuthUser> {
  const auth = await getAuthContext();

  if (!auth.configured || !auth.user || !auth.user.isActive) {
    redirect(`/${locale}/admin/login`);
  }

  if (!userHasPermission(auth.user, permission)) {
    redirect(`/${locale}/admin`);
  }

  return auth.user;
}

export function safeRedirectPath(value: string | null, fallback: string): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}
