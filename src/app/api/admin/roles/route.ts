import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]{1,39}$/),
  description: z.string().max(300).optional().nullable(),
  isSystem: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission("roles.manage");
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.session.supabase.from("roles").select("*").order("name");
  if (error) return apiError(500, "server_error", "Roles could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("roles.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid role data.");
  const v = parsed.data;
  const { data, error } = await auth.session.supabase.from("roles").insert({
    name: v.name,
    description: v.description ?? null,
    is_system: v.isSystem ?? false,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.role_created", tableName: "roles", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}