import { z } from "zod";
import {
  apiError,
  apiOk,
  apiRateLimited,
  readJsonBody,
  requireSameOrigin,
} from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { checkRateLimit, clientAddress } from "@/lib/auth/rate-limit";
import { getSiteUrl } from "@/lib/site";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.email(),
  password: z.string().min(8).max(200),
  locale: z.enum(["en", "ar"]).optional(),
});

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const limit = checkRateLimit(`auth:register:${clientAddress(request)}`, {
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.allowed) return apiRateLimited(limit.retryAfterSeconds);

  const parsed = registerSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return apiError(
      400,
      "invalid_input",
      "Check the form values and try again.",
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const { fullName, password } = parsed.data;
  const locale = parsed.data.locale ?? "en";

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return apiError(
      503,
      "auth_not_configured",
      "Authentication is not configured.",
    );
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Only display preferences are stored in metadata. Roles are never read
      // from sign-up metadata; the database trigger assigns the customer role.
      data: { full_name: fullName, preferred_locale: locale },
      emailRedirectTo: `${getSiteUrl()}/api/auth/callback?next=${encodeURIComponent(`/${locale}`)}`,
    },
  });

  if (error) {
    const code = error.code ?? "";
    const message = error.message.toLowerCase();

    // Do not reveal whether an email is already registered.
    if (
      code === "user_already_exists" ||
      error.status === 422 ||
      message.includes("already")
    ) {
      return apiOk({ requiresEmailConfirmation: true });
    }

    if (error.status === 429) {
      return apiError(429, "rate_limited", "Too many attempts. Try again later.");
    }

    return apiError(
      400,
      "register_failed",
      "The account could not be created.",
    );
  }

  if (data.session && data.user) {
    await writeAuditLog({
      actorUserId: data.user.id,
      action: "auth.register",
      tableName: "profiles",
      recordPk: data.user.id,
      newData: { preferred_locale: locale },
    });
    return apiOk({ requiresEmailConfirmation: false, redirectTo: "/" });
  }

  return apiOk({ requiresEmailConfirmation: true });
}
