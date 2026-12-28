import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  parentId: z.uuid().optional().nullable(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  nameEn: z.string().min(1).max(120),
  nameAr: z.string().min(1).max(120),
  icon: z.string().max(60).optional().nullable(),
  displayOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission("products.manage");
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.session.supabase.from("categories").select("*").order("display_order");
  if (error) return apiError(500, "server_error", "Categories could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("products.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid category data.");
  const v = parsed.data;
  const { data, error } = await auth.session.supabase.from("categories").insert({
    parent_id: v.parentId ?? null,
    slug: v.slug,
    name_en: v.nameEn,
    name_ar: v.nameAr,
    icon: v.icon ?? null,
    display_order: v.displayOrder ?? 0,
    is_active: v.isActive ?? true,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.category_created", tableName: "categories", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}