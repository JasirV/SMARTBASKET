import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  supermarketId: z.uuid(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  nameEn: z.string().min(1).max(120),
  nameAr: z.string().min(1).max(120),
  emirate: z.enum(["Abu Dhabi","Dubai","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"]),
  area: z.string().max(120).optional().nullable(),
  addressLine: z.string().max(240).optional().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  phone: z.string().max(32).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission("supermarkets.manage");
  if (!auth.ok) return auth.response;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  let query = auth.session.supabase.from("branches").select("*").order("name_en");
  if (isManager) query = query.in("supermarket_id", user.supermarketIds);
  const { data, error } = await query;
  if (error) return apiError(500, "server_error", "Branches could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("supermarkets.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid branch data.");
  const v = parsed.data;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager && !user.supermarketIds.includes(v.supermarketId)) {
    return apiError(403, "forbidden", "You do not have access to this supermarket.");
  }
  const { data, error } = await auth.session.supabase.from("branches").insert({
    supermarket_id: v.supermarketId,
    slug: v.slug,
    name_en: v.nameEn,
    name_ar: v.nameAr,
    emirate: v.emirate,
    area: v.area ?? null,
    address_line: v.addressLine ?? null,
    latitude: v.latitude,
    longitude: v.longitude,
    phone: v.phone ?? null,
    is_active: v.isActive ?? true,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.branch_created", tableName: "branches", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}