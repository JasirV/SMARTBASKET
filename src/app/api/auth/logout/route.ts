import { apiError, apiOk, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return apiOk();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.auth.signOut();

  if (error) {
    return apiError(500, "logout_failed", "Sign out failed. Try again.");
  }

  if (user) {
    await writeAuditLog({ actorUserId: user.id, action: "auth.logout" });
  }

  return apiOk();
}
