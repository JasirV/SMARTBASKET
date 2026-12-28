import type {
  ImportDataset,
  ImportExecutionResult,
  ImportJobStore,
  ImportPayload,
  ImportPreview,
  ImportRecordContext,
  ImportResultSummary,
  ImportRowResult,
  ImportWriter,
  ValidationIssue,
} from "../types";

/**
 * Step 10 (save data), step 11 (search index), and step 12 (record results).
 *
 * The executor is storage-agnostic. The server passes a Supabase writer and
 * job store; tests and the local sample script pass the in-memory versions.
 * Product search is a set of PostgreSQL expression indexes, so the search
 * index updates automatically when rows are saved (step 11).
 */

export interface ExecuteImportOptions {
  preview: ImportPreview;
  payload: ImportPayload;
  writer: ImportWriter;
  jobStore: ImportJobStore;
  actorUserId: string | null;
  sourceId: string;
  sourceName: string | null;
  fileName: string | null;
  fileFormat: string | null;
  retryOf?: string | null;
  now?: Date;
}

export async function executeImport(
  options: ExecuteImportOptions,
): Promise<ImportExecutionResult> {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const { preview, payload, writer, jobStore } = options;

  // Step 12: create the job record before writing rows.
  const job = await jobStore.createJob({
    sourceId: options.sourceId,
    dataset: payload.dataset,
    actorUserId: options.actorUserId,
    total: preview.records.length,
    fileName: options.fileName,
    fileFormat: options.fileFormat,
    payload,
    retryOf: options.retryOf ?? null,
    now: nowIso,
    metadata: {
      dataset: payload.dataset,
      fileName: options.fileName,
      fileFormat: options.fileFormat,
      retryOf: options.retryOf ?? null,
      searchIndex: preview.searchIndex,
      previewSummary: preview.summary,
    },
  });

  const rows: ImportRowResult[] = [];
  const summary: ImportResultSummary = {
    total: preview.records.length,
    created: 0,
    updated: 0,
    unchanged: 0,
    skipped: 0,
    failed: 0,
    warnings: preview.summary.warnings,
  };

  try {
    for (const record of preview.records) {
      const issues: ValidationIssue[] = [...record.issues];

      if (record.action === "failed") {
        summary.failed += 1;
        rows.push({
          rowNumber: record.rowNumber,
          status: "failed",
          action: record.action,
          issues,
          rowData: record.raw,
          targetId: null,
        });
        continue;
      }
      if (record.action === "skipped") {
        summary.skipped += 1;
        rows.push({
          rowNumber: record.rowNumber,
          status: "skipped",
          action: record.action,
          issues,
          rowData: record.raw,
          targetId: null,
        });
        continue;
      }
      if (record.action === "unchanged") {
        summary.unchanged += 1;
        rows.push({
          rowNumber: record.rowNumber,
          status: "unchanged",
          action: record.action,
          issues,
          rowData: record.raw,
          targetId: record.targetId,
        });
        continue;
      }

      const context: ImportRecordContext = {
        dataset: payload.dataset,
        actorUserId: options.actorUserId,
        now: nowIso,
        sourceId: options.sourceId,
        sourceReference: record.freshness?.sourceReference ?? "",
        sourceUrl: record.freshness?.sourceUrl ?? null,
      };

      try {
        // Step 10: save the row. The database trigger writes price_history.
        const result = await writer.apply(record, context);
        if (record.action === "create") {
          summary.created += 1;
          rows.push({
            rowNumber: record.rowNumber,
            status: "created",
            action: record.action,
            issues,
            rowData: record.raw,
            targetId: result.id,
          });
        } else {
          summary.updated += 1;
          rows.push({
            rowNumber: record.rowNumber,
            status: "updated",
            action: record.action,
            issues,
            rowData: record.raw,
            targetId: result.id,
          });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "The row could not be saved.";
        issues.push({
          row: record.rowNumber,
          code: "write_failed",
          message: message.slice(0, 200),
          severity: "error",
        });
        summary.failed += 1;
        rows.push({
          rowNumber: record.rowNumber,
          status: "failed",
          action: record.action,
          issues,
          rowData: record.raw,
          targetId: record.targetId,
        });
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "The import failed.";
    const failedRows = rows.length;
    summary.failed += preview.records.length - failedRows;
    await jobStore.recordRows(job.id, rows).catch(() => undefined);
    await jobStore.finishJob(job.id, {
      status: "failed",
      finishedAt: (options.now ?? new Date()).toISOString(),
      processed: 0,
      failed: summary.failed,
      created: summary.created,
      updated: summary.updated,
      skipped: summary.unchanged + summary.skipped,
      errorMessage: message.slice(0, 500),
      metadata: {
        dataset: payload.dataset,
        fileName: options.fileName,
        summary,
        searchIndex: preview.searchIndex,
      },
    });
    return {
      jobId: job.id,
      status: "failed",
      summary,
      rows,
      errorMessage: message.slice(0, 500),
    };
  }

  const processed = summary.created + summary.updated + summary.unchanged + summary.skipped;
  const status: "succeeded" | "failed" = "succeeded";

  // Step 12: save final counts, summary, and per-row results.
  await jobStore.recordRows(job.id, rows);
  await jobStore.finishJob(job.id, {
    status,
    finishedAt: (options.now ?? new Date()).toISOString(),
    processed,
    failed: summary.failed,
    created: summary.created,
    updated: summary.updated,
    skipped: summary.unchanged + summary.skipped,
    errorMessage: null,
    metadata: {
      dataset: payload.dataset,
      fileName: options.fileName,
      fileFormat: options.fileFormat,
      sourceName: options.sourceName,
      retryOf: options.retryOf ?? null,
      summary,
      searchIndex: preview.searchIndex,
      // Step 11: explain the search index status in the job record.
      searchIndexUpdated: true,
    },
  });

  return {
    jobId: job.id,
    status,
    summary,
    rows,
    errorMessage: null,
  };
}

/** True when the preview has at least one row to create or update. */
export function hasImportableRows(preview: ImportPreview): boolean {
  return preview.records.some(
    (record) => record.action === "create" || record.action === "update",
  );
}

export function datasetJobType(dataset: ImportDataset): string {
  return dataset;
}
