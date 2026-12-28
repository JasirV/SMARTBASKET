import type { RawRow } from "../types";
import { canonicalHeader } from "./csv";

/**
 * Prepared connectors for authorized data sources.
 *
 * None of these connectors is active without credentials and permission from
 * the source owner. They never scrape or bypass access controls. Each
 * connector reads its endpoint and token from environment variables, fetches
 * an authorized JSON export, and converts it into import rows that still go
 * through the same validation pipeline as CSV uploads.
 */

export const SOURCE_TYPES = [
  "manual",
  "csv_import",
  "excel_import",
  "flyer_upload",
  "api",
  "feed",
  "partner",
  "d4d",
  "seed",
] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];

export function isSourceType(value: string): value is SourceType {
  return (SOURCE_TYPES as readonly string[]).includes(value);
}

export const CONNECTOR_KEYS = [
  "authorized_api",
  "official_feed",
  "data_partnership",
  "d4d",
] as const;

export type ConnectorKey = (typeof CONNECTOR_KEYS)[number];

export function isConnectorKey(value: string): value is ConnectorKey {
  return (CONNECTOR_KEYS as readonly string[]).includes(value);
}

export interface ConnectorDefinition {
  key: ConnectorKey;
  label: string;
  sourceType: SourceType;
  description: string;
  /** Environment variable names only. Values are never stored or shown. */
  envVars: [string, string];
  authorizationNote: string;
}

export const CONNECTOR_DEFINITIONS: readonly ConnectorDefinition[] = [
  {
    key: "authorized_api",
    label: "Authorized supermarket API",
    sourceType: "api",
    description: "Pulls products, prices, or offers from an API the supermarket has authorized.",
    envVars: ["INGESTION_API_URL", "INGESTION_API_TOKEN"],
    authorizationNote: "Requires a written data agreement with the source owner.",
  },
  {
    key: "official_feed",
    label: "Official supermarket feed",
    sourceType: "feed",
    description: "Reads an official feed URL given by the supermarket or its partner.",
    envVars: ["INGESTION_FEED_URL", "INGESTION_FEED_TOKEN"],
    authorizationNote: "Use only the feed URL and terms provided by the source owner.",
  },
  {
    key: "data_partnership",
    label: "Authorized data partnership",
    sourceType: "partner",
    description: "Uses a permitted partner export for products and prices.",
    envVars: ["INGESTION_PARTNER_URL", "INGESTION_PARTNER_TOKEN"],
    authorizationNote: "Allowed only inside a signed data partnership scope.",
  },
  {
    key: "d4d",
    label: "Permitted D4D integration",
    sourceType: "d4d",
    description: "Prepared connector for a permitted D4D data exchange.",
    envVars: ["D4D_API_URL", "D4D_API_KEY"],
    authorizationNote: "Requires D4D permission and an approved data-sharing agreement.",
  },
];

export interface ConnectorStatus extends ConnectorDefinition {
  configured: boolean;
  missingEnvVars: string[];
}

type Env = Record<string, string | undefined>;

/** Returns connector status. Secrets are never returned, only env var names. */
export function getConnectorStatuses(env: Env = process.env): ConnectorStatus[] {
  return CONNECTOR_DEFINITIONS.map((definition) => {
    const missingEnvVars = definition.envVars.filter((name) => !env[name]?.trim());
    return { ...definition, configured: missingEnvVars.length === 0, missingEnvVars };
  });
}

export type ConnectorFetchResult =
  | { ok: true; headers: string[]; rows: RawRow[] }
  | {
      ok: false;
      code:
        | "connector_not_found"
        | "connector_not_configured"
        | "connector_request_failed"
        | "connector_invalid_response";
      message: string;
      missingEnvVars?: string[];
    };

/**
 * Fetches rows from a configured connector. Not called automatically by the
 * app. An operator must set the connector env vars and start the import.
 */
export async function fetchConnectorRows(
  key: ConnectorKey,
  env: Env = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<ConnectorFetchResult> {
  const definition = CONNECTOR_DEFINITIONS.find((item) => item.key === key);
  if (!definition) {
    return { ok: false, code: "connector_not_found", message: "Unknown connector." };
  }
  const missingEnvVars = definition.envVars.filter((name) => !env[name]?.trim());
  if (missingEnvVars.length > 0) {
    return {
      ok: false,
      code: "connector_not_configured",
      message: `${definition.label} is not configured. It needs credentials and source authorization.`,
      missingEnvVars,
    };
  }

  const [urlVar, tokenVar] = definition.envVars;
  const url = env[urlVar] as string;
  const token = env[tokenVar] as string;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return {
      ok: false,
      code: "connector_request_failed",
      message: "The connector endpoint could not be reached.",
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      code: "connector_request_failed",
      message: `The connector endpoint returned HTTP ${response.status}.`,
    };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return {
      ok: false,
      code: "connector_invalid_response",
      message: "The connector endpoint did not return valid JSON.",
    };
  }

  const list =
    Array.isArray(body)
      ? body
      : body && typeof body === "object" && Array.isArray((body as { rows?: unknown }).rows)
        ? ((body as { rows: unknown[] }).rows)
        : null;
  if (!list || list.length === 0) {
    return {
      ok: false,
      code: "connector_invalid_response",
      message: "The connector response must be a JSON array or an object with a rows array.",
    };
  }

  const headers: string[] = [];
  const normalizedRows: Record<string, string>[] = [];
  for (let index = 0; index < list.length; index += 1) {
    const item = list[index];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return {
        ok: false,
        code: "connector_invalid_response",
        message: `Row ${index + 1} in the connector response is not an object.`,
      };
    }
    const row: Record<string, string> = {};
    for (const [rawKey, value] of Object.entries(item as Record<string, unknown>)) {
      const key = canonicalHeader(rawKey);
      if (!headers.includes(key)) headers.push(key);
      row[key] = value === null || value === undefined ? "" : String(value);
    }
    normalizedRows.push(row);
  }

  return {
    ok: true,
    headers,
    rows: normalizedRows.map((values, index) => ({ rowNumber: index + 2, values })),
  };
}
