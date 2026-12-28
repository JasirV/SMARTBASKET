import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  categoryId: z.uuid().optional().nullable(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  nameEn: z.string().min(1).max(160),
  nameAr: z.string().min(1).max(160),
  brand: z.string().max(80).optional().nullable(),
  barcode: z.string().regex(/^[0-9]{8,14}$/).optional().nullable(),
  unit: z.enum(["piece","g","kg","ml","l","pack","box","bag","bottle","can","jar","tub","carton","roll"]),
  quantity: z.number().positive().optional(),
  descriptionEn: z.string().max(2000).optional().nullable(),
  descriptionAr: z.string().max(2000).optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission("products.manage");
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.session.supabase.from("products").select("*").order("name_en");
  if (error) return apiError(500, "server_error", "Products could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("products.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid product data.");
  const v = parsed.data;
  const { data, error } = await auth.session.supabase.from("products").insert({
    category_id: v.categoryId ?? null,
    slug: v.slug,
    name_en: v.nameEn,
    name_ar: v.nameAr,
    brand: v.brand ?? null,
    barcode: v.barcode ?? null,
    unit: v.unit,
    quantity: v.quantity ?? 1,
    description_en: v.descriptionEn ?? null,
    description_ar: v.descriptionAr ?? null,
    image_url: v.imageUrl ?? null,
    is_active: v.isActive ?? true,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.product_created", tableName: "products", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}