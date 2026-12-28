import { apiError, apiOk, requireApiPermission } from "@/lib/auth/api";

/** Recent audit log rows for staff with audit.read. */
export async function GET(request: Request) {
  const auth = await requireApiPermission("audit.read");
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const requested = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(requested)
    ? Math.min(Math.max(Math.trunc(requested), 1), 200)
    : 50;

  const { data, error } = await auth.session.supabase
    .from("audit_logs")
    .select(
      "id, occurred_at, actor_user_id, actor_type, action, table_name, record_pk",
    )
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (error) {
    return apiError(500, "server_error", "Audit logs could not be loaded.");
  }

  return apiOk({ items: data ?? [] });
}
