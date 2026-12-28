import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(500).optional().nullable(),
  sourceType: z.enum(["manual","flyer_upload","csv_import","excel_import","api","feed","partner","d4d","seed"]).optional(),
  baseUrl: z.string().url().optional().nullable(),
  connectorKey: z.enum(["authorized_api","official_feed","data_partnership","d4d"]).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");
  const v = parsed.data;
  const update: Record<string, unknown> = {};
  if (v.slug !== undefined) update.slug = v.slug;
  if (v.name !== undefined) update.name = v.name;
  if (v.description !== undefined) update.description = v.description;
  if (v.sourceType !== undefined) update.source_type = v.sourceType;
  if (v.baseUrl !== undefined) update.base_url = v.baseUrl;
  if (v.connectorKey !== undefined) update.connector_key = v.connectorKey;
  if (v.isActive !== undefined) update.is_active = v.isActive;
  const { data, error } = await auth.session.supabase.from("data_sources").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.data_source_updated", tableName: "data_sources", recordPk: id, newData: data });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const { error } = await auth.session.supabase.from("data_sources").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.data_source_deleted", tableName: "data_sources", recordPk: id });
  return apiOk();
}