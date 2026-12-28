import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, authenticateApi, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  fullName: z.string().max(120).optional().nullable(),
  preferredLocale: z.enum(["en","ar"]).optional(),
  phone: z.string().max(32).optional().nullable(),
});

export async function GET() {
  const auth = await authenticateApi();
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.session.supabase
    .from("profiles")
    .select("id, full_name, preferred_locale, phone")
    .eq("id", auth.session.user.id)
    .single();
  if (error) return apiError(500, "server_error", "Profile could not be loaded.");
  return apiOk({ profile: data });
}

export async function PATCH(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await authenticateApi();
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");
  const v = parsed.data;
  const update: Record<string, unknown> = {};
  if (v.fullName !== undefined) update.full_name = v.fullName;
  if (v.preferredLocale !== undefined) update.preferred_locale = v.preferredLocale;
  if (v.phone !== undefined) update.phone = v.phone;
  const { data, error } = await auth.session.supabase
    .from("profiles")
    .update(update as never)
    .eq("id", auth.session.user.id)
    .select()
    .single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.profile_updated", tableName: "profiles", recordPk: auth.session.user.id, newData: data });
  return apiOk({ profile: data });
}