import { apiError, apiOk, requireApiPermission } from "@/lib/auth/api";

/** Data sources and recent import jobs for staff with imports.manage. */
export async function GET() {
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;

  const { supabase } = auth.session;

  const [sourcesResult, jobsResult] = await Promise.all([
    supabase
      .from("data_sources")
      .select("id, slug, name, source_type, is_active, base_url, created_at")
      .order("name", { ascending: true }),
    supabase
      .from("data_import_jobs")
      .select(
        "id, source_id, job_type, status, started_at, finished_at, records_total, records_processed, records_failed, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (sourcesResult.error || jobsResult.error) {
    return apiError(500, "server_error", "Import data could not be loaded.");
  }

  return apiOk({
    sources: sourcesResult.data ?? [],
    jobs: jobsResult.data ?? [],
  });
}
