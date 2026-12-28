import { apiError, apiOk, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { parseImportRequest } from "@/features/ingestion/lib/request";
import { runImportPipeline } from "@/features/ingestion/lib/pipeline";
import { loadExistingCatalog } from "@/features/ingestion/lib/snapshot";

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

/** Validates an uploaded file or CSV text and returns a preview. Does not save data. */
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

  return apiOk({ preview });
}
