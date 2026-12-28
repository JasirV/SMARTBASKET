import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  branchId: z.uuid(),
  nameEn: z.string().min(1).max(80),
  nameAr: z.string().min(1).max(80),
  widthM: z.number().positive().optional().nullable(),
  heightM: z.number().positive().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let allowedBranchIds: string[] | null = null;
  if (isManager) {
    const { data: branches } = await auth.session.supabase
      .from("branches")
      .select("id")
      .in("supermarket_id", user.supermarketIds);
    allowedBranchIds = (branches ?? []).map((b) => b.id);
    if (allowedBranchIds.length === 0) return apiOk({ items: [] });
  }

  let query = auth.session.supabase.from("store_maps").select("*").order("name_en");
  if (allowedBranchIds) query = query.in("branch_id", allowedBranchIds);
  const { data, error } = await query;
  if (error) return apiError(500, "server_error", "Store maps could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid store map data.");
  const v = parsed.data;

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager) {
    const { data: branch } = await auth.session.supabase
      .from("branches")
      .select("supermarket_id")
      .eq("id", v.branchId)
      .maybeSingle();
    if (!branch || !user.supermarketIds.includes(branch.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this branch.");
    }
  }
  const { data, error } = await auth.session.supabase.from("store_maps").insert({
    branch_id: v.branchId,
    name_en: v.nameEn,
    name_ar: v.nameAr,
    width_m: v.widthM ?? null,
    height_m: v.heightM ?? null,
    is_active: v.isActive ?? true,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.store_map_created", tableName: "store_maps", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}