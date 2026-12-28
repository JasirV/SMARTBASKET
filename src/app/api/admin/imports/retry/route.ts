import { z } from "zod";
import { apiError, apiOk, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { runImportPipeline } from "@/features/ingestion/lib/pipeline";
import { loadExistingCatalog } from "@/features/ingestion/lib/snapshot";
import { executeImport, hasImportableRows } from "@/features/ingestion/lib/executor";
import { createSupabaseImportWriter } from "@/features/ingestion/lib/supabase-writer";
import { createSupabaseJobStore, readStoredPayload } from "@/features/ingestion/lib/supabase-job-store";
import { isImportDataset } from "@/features/ingestion/types";

const bodySchema = z.object({ jobId: z.uuid() });

/** Retries a stored import job using its saved source_payload. */
export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid import job id.");

  const jobResult = await auth.session.supabase
    .from("data_import_jobs")
    .select("id, job_type, file_name, file_format, source_id, source_payload")
    .eq("id", parsed.data.jobId)
    .maybeSingle();
  if (jobResult.error) return apiError(500, "server_error", "The import job could not be loaded.");
  if (!jobResult.data) return apiError(404, "not_found", "The import job was not found.");

  const payload = readStoredPayload(jobResult.data.source_payload);
  if (!payload || !isImportDataset(jobResult.data.job_type)) {
    return apiError(400, "payload_unavailable", "This job has no stored rows to retry.");
  }

  const sourceResult = await auth.session.supabase
    .from("data_sources")
    .select("id, name")
    .eq("id", jobResult.data.source_id)
    .maybeSingle();
  if (sourceResult.error) return apiError(500, "server_error", "The data source could not be loaded.");
  if (!sourceResult.data) return apiError(404, "not_found", "The data source was not found.");

  let existing;
  try {
    existing = await loadExistingCatalog(auth.session.supabase);
  } catch {
    return apiError(503, "catalog_unavailable", "The catalog could not be loaded.");
  }

  const preview = runImportPipeline({
    payload,
    existing,
    source: { id: sourceResult.data.id, name: sourceResult.data.name },
  });
  if (preview.fatalErrors.some((issue) => issue.severity === "error")) {
    return apiError(400, "invalid_file", preview.fatalErrors[0]?.message ?? "The stored rows are not valid.");
  }
  if (!hasImportableRows(preview)) {
    return apiError(400, "nothing_to_import", "The stored rows are already up to date.");
  }

  const result = await executeImport({
    preview,
    payload,
    writer: createSupabaseImportWriter(auth.session.supabase),
    jobStore: createSupabaseJobStore(auth.session.supabase),
    actorUserId: auth.session.user.id,
    sourceId: sourceResult.data.id,
    sourceName: sourceResult.data.name,
    fileName: jobResult.data.file_name,
    fileFormat: jobResult.data.file_format,
    retryOf: jobResult.data.id,
    now: new Date(),
  });

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.import_retried",
    tableName: "data_import_jobs",
    recordPk: result.jobId,
    newData: { retryOf: jobResult.data.id, status: result.status, summary: result.summary },
  });

  return apiOk({ jobId: result.jobId, status: result.status, summary: result.summary, rows: result.rows });
}
