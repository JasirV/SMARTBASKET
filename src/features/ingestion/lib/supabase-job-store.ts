import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "../../../types/database";
import type {
  ImportJobStore,
  ImportPayload,
  ImportRowResult,
  JobCreateInput,
  JobFinishInput,
} from "../types";

type Tables = Database["public"]["Tables"];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuidOrNull(value: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

/**
 * Supabase-backed import job store. Writes data_import_jobs and
 * data_import_job_rows with the signed-in admin's session client.
 * The parsed source payload is kept in the job row so a failed or old import
 * can be retried without uploading the file again.
 */
export function createSupabaseJobStore(
  supabase: SupabaseClient<Database>,
): ImportJobStore {
  return {
    async createJob(input: JobCreateInput) {
      const row: Tables["data_import_jobs"]["Insert"] = {
        source_id: input.sourceId,
        job_type: input.dataset,
        status: "running",
        triggered_by: input.actorUserId,
        started_at: input.now,
        records_total: input.total,
        file_name: input.fileName,
        file_format:
          input.fileFormat === "manual_csv" ? "manual" : input.fileFormat,
        dry_run: false,
        retry_of: input.retryOf,
        source_payload: input.payload as unknown as Json,
        metadata: input.metadata as Json,
      };
      const result = await supabase
        .from("data_import_jobs")
        .insert(row)
        .select("id")
        .single();
      if (result.error || !result.data) {
        throw new Error(result.error?.message ?? "Import job could not be created.");
      }
      return { id: result.data.id };
    },

    async finishJob(jobId: string, input: JobFinishInput) {
      const update: Tables["data_import_jobs"]["Update"] = {
        status: input.status,
        finished_at: input.finishedAt,
        records_processed: input.processed,
        records_failed: input.failed,
        records_created: input.created,
        records_updated: input.updated,
        records_skipped: input.skipped,
        error_message: input.errorMessage,
        metadata: input.metadata as Json,
      };
      const result = await supabase
        .from("data_import_jobs")
        .update(update)
        .eq("id", jobId);
      if (result.error) {
        throw new Error(result.error.message);
      }
    },

    async recordRows(jobId: string, rows: ImportRowResult[]) {
      if (rows.length === 0) return;
      const inserts: Tables["data_import_job_rows"]["Insert"][] = rows.map((row) => ({
        job_id: jobId,
        row_number: row.rowNumber,
        status: row.status,
        issues: row.issues as unknown as Json,
        row_data: (row.rowData ?? null) as unknown as Json,
        target_id: uuidOrNull(row.targetId),
      }));
      const result = await supabase.from("data_import_job_rows").insert(inserts);
      if (result.error) {
        throw new Error(result.error.message);
      }
    },
  };
}

/** Narrows an unknown JSON value into a stored import payload. */
export function readStoredPayload(value: unknown): ImportPayload | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    record.dataset !== "products" &&
    record.dataset !== "prices" &&
    record.dataset !== "offers" &&
    record.dataset !== "flyers"
  ) {
    return null;
  }
  if (!Array.isArray(record.headers) || !Array.isArray(record.rows)) return null;
  const headers = record.headers.filter((item): item is string => typeof item === "string");
  const rows: ImportPayload["rows"] = [];
  for (const item of record.rows) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const row = item as Record<string, unknown>;
    if (typeof row.rowNumber !== "number") return null;
    if (!row.values || typeof row.values !== "object" || Array.isArray(row.values)) return null;
    const values: Record<string, string> = {};
    for (const [key, val] of Object.entries(row.values as Record<string, unknown>)) {
      values[key] = typeof val === "string" ? val : String(val ?? "");
    }
    rows.push({ rowNumber: row.rowNumber, values });
  }
  return { dataset: record.dataset, headers, rows };
}
