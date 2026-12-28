import { apiError, apiOk, requireApiPermission } from "@/lib/auth/api";

/** Price comparison statistics for staff with reports.read. */
export async function GET() {
  const auth = await requireApiPermission("reports.read");
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.session.supabase
    .from("comparison_statistics")
    .select("*")
    .order("product_name_en", { ascending: true })
    .limit(200);

  if (error) {
    return apiError(500, "server_error", "Report data could not be loaded.");
  }

  return apiOk({ items: data ?? [] });
}
