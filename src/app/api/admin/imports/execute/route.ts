import { apiError, apiOk, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { parseImportRequest } from "@/features/ingestion/lib/request";
import { runImportPipeline } from "@/features/ingestion/lib/pipeline";
import { loadExistingCatalog } from "@/features/ingestion/lib/snapshot";
import { executeImport, hasImportableRows } from "@/features/ingestion/lib/executor";
import { createSupabaseImportWriter } from "@/features/ingestion/lib/supabase-writer";
import { createSupabaseJobStore } from "@/features/ingestion/lib/supabase-job-store";

const STATUS_BY_ERROR: Record<string, number> = {
  invalid_request: 400,
  invalid_dataset: 400,
  invalid_source: 400,
  empty_file: 400,
  empty_input: 400,
  file_too_large: 413,
  unsupported_file_type: 415,
  invalid_file: 400,
};

/** Validates, saves, and records an import job. Runs with the admin's session client. */
export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;

  const parsed = await parseImportRequest(request);
  if (!parsed.ok) {
    return apiError(STATUS_BY_ERROR[parsed.error] ?? 400, parsed.error, parsed.message);
  }

  let existing;
  try {
    existing = await loadExistingCatalog(auth.session.supabase);
  } catch {
    return apiError(503, "catalog_unavailable", "The catalog could not be loaded.");
  }

  const sourceResult = await auth.session.supabase
    .from("data_sources")
    .select("id, name")
    .eq("id", parsed.input.sourceId)
    .maybeSingle();
  if (sourceResult.error) {
    return apiError(500, "server_error", "The data source could not be loaded.");
  }
  if (!sourceResult.data) {
    return apiError(404, "not_found", "The data source was not found.");
  }

  const preview = runImportPipeline({
    payload: parsed.input.payload,
    existing,
    source: { id: sourceResult.data.id, name: sourceResult.data.name },
  });

  if (preview.fatalErrors.some((issue) => issue.severity === "error")) {
    return apiError(400, "invalid_file", preview.fatalErrors[0]?.message ?? "The file is not valid.");
  }
  if (!hasImportableRows(preview)) {
    return apiError(400, "nothing_to_import", "The file has no new or changed rows to import.");
  }

  const result = await executeImport({
    preview,
    payload: parsed.input.payload,
    writer: createSupabaseImportWriter(auth.session.supabase),
    jobStore: createSupabaseJobStore(auth.session.supabase),
    actorUserId: auth.session.user.id,
    sourceId: sourceResult.data.id,
    sourceName: sourceResult.data.name,
    fileName: parsed.input.fileName,
    fileFormat: parsed.input.fileFormat,
    now: new Date(),
  });

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.import_executed",
    tableName: "data_import_jobs",
    recordPk: result.jobId,
    newData: { dataset: parsed.input.dataset, status: result.status, summary: result.summary },
  });

  return apiOk({ jobId: result.jobId, status: result.status, summary: result.summary, rows: result.rows });
}
