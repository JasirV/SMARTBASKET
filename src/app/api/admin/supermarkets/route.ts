import { z } from "zod";
import {
  apiError,
  apiOk,
  dbErrorToResponse,
  readJsonBody,
  requireApiPermission,
  requireSameOrigin,
} from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  nameEn: z.string().min(1).max(120),
  nameAr: z.string().min(1).max(120),
  descriptionEn: z.string().max(500).optional().nullable(),
  descriptionAr: z.string().max(500).optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
  websiteUrl: z.string().url().optional().nullable(),
  displayOrder: z.number().int().optional(),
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

  let query = auth.session.supabase
    .from("supermarkets")
    .select("*")
    .order("display_order", { ascending: true });
  if (isManager) query = query.in("id", user.supermarketIds);

  const { data, error } = await query;

  if (error) return apiError(500, "server_error", "Supermarkets could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const auth = await requireApiPermission("supermarkets.manage");
  if (!auth.ok) return auth.response;

  const user = auth.session.user;
  const isAdmin =
    user.roles.includes("admin") || user.roles.includes("super_admin");
  if (!isAdmin) {
    return apiError(
      403,
      "forbidden",
      "Only administrators can create supermarkets.",
    );
  }

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid supermarket data.");

  const v = parsed.data;
  const { data, error } = await auth.session.supabase
    .from("supermarkets")
    .insert({
      slug: v.slug,
      name_en: v.nameEn,
      name_ar: v.nameAr,
      description_en: v.descriptionEn ?? null,
      description_ar: v.descriptionAr ?? null,
      logo_url: v.logoUrl ?? null,
      website_url: v.websiteUrl ?? null,
      display_order: v.displayOrder ?? 0,
      is_active: v.isActive ?? true,
    })
    .select()
    .single();

  if (error) return dbErrorToResponse(error);

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.supermarket_created",
    tableName: "supermarkets",
    recordPk: data.id,
    newData: data,
  });

  return apiOk({ item: data }, 201);
}