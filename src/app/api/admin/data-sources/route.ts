import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional().nullable(),
  sourceType: z.enum(["manual","flyer_upload","csv_import","excel_import","api","feed","partner","d4d","seed"]),
  baseUrl: z.string().url().optional().nullable(),
  connectorKey: z.enum(["authorized_api","official_feed","data_partnership","d4d"]).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.session.supabase.from("data_sources").select("*").order("name");
  if (error) return apiError(500, "server_error", "Data sources could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data source.");
  const v = parsed.data;
  const { data, error } = await auth.session.supabase.from("data_sources").insert({
    slug: v.slug,
    name: v.name,
    description: v.description ?? null,
    source_type: v.sourceType,
    base_url: v.baseUrl ?? null,
    connector_key: v.connectorKey ?? null,
    is_active: v.isActive ?? true,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.data_source_created", tableName: "data_sources", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}