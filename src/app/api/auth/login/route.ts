import { z } from "zod";
import {
  apiError,
  apiOk,
  apiRateLimited,
  readJsonBody,
  requireSameOrigin,
} from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { isStaffUser } from "@/lib/auth/permissions";
import { checkRateLimit, clientAddress } from "@/lib/auth/rate-limit";
import { loadAuthUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(200),
  admin: z.boolean().optional(),
});

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const limit = checkRateLimit(`auth:login:${clientAddress(request)}`, {
    limit: 10,
    windowMs: 5 * 60 * 1000,
  });
  if (!limit.allowed) return apiRateLimited(limit.retryAfterSeconds);

  const parsed = loginSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return apiError(400, "invalid_input", "Enter a valid email and password.");
  }

  const email = parsed.data.email.trim().toLowerCase();
  const { password } = parsed.data;
  const adminIntent = parsed.data.admin === true;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return apiError(
      503,
      "auth_not_configured",
      "Authentication is not configured.",
    );
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    await writeAuditLog({
      actorUserId: null,
      actorType: "system",
      action: adminIntent ? "auth.admin_login_failed" : "auth.login_failed",
    });
    return apiError(
      401,
      "invalid_credentials",
      "The email or password is not correct.",
    );
  }

  // Load roles and permissions from the database, not from the request.
  const user = await loadAuthUser(supabase);

  if (!user || !user.isActive) {
    await supabase.auth.signOut();
    return apiError(403, "account_inactive", "This account is inactive.");
  }

  const staff = isStaffUser(user.roles, user.permissions);

  if (adminIntent && !staff) {
    await supabase.auth.signOut();
    await writeAuditLog({
      actorUserId: user.id,
      action: "auth.admin_login_denied",
    });
    return apiError(
      403,
      "no_admin_access",
      "This account has no admin access.",
    );
  }

  await writeAuditLog({
    actorUserId: user.id,
    action: adminIntent ? "auth.admin_login" : "auth.login",
    tableName: "profiles",
    recordPk: user.id,
  });

  return apiOk({ redirectTo: staff ? "/admin" : "/" });
}
