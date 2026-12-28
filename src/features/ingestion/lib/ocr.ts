/**
 * Optional flyer OCR module.
 *
 * OCR is not a dependency of the MVP and is never required. When
 * OCR_API_URL and OCR_API_KEY are set, this module sends a flyer image to the
 * configured OCR provider and returns its text for review in the admin area.
 * Without those variables it reports "not configured" and does nothing.
 */

type Env = Record<string, string | undefined>;

export interface OcrStatus {
  configured: boolean;
  provider: string | null;
  requiredEnv: string[];
}

export function getOcrStatus(env: Env = process.env): OcrStatus {
  const configured = Boolean(env.OCR_API_URL?.trim() && env.OCR_API_KEY?.trim());
  return {
    configured,
    provider: configured ? (env.OCR_PROVIDER?.trim() || "configured OCR service") : null,
    requiredEnv: ["OCR_API_URL", "OCR_API_KEY"],
  };
}

export type OcrResult =
  | { ok: true; provider: string; text: string }
  | {
      ok: false;
      code: "not_configured" | "invalid_input" | "provider_error";
      message: string;
    };

export interface OcrInput {
  imageUrl?: string;
  imageBase64?: string;
}

export interface OcrOptions {
  env?: Env;
  fetchImpl?: typeof fetch;
}

export async function extractTextFromFlyer(
  input: OcrInput,
  options: OcrOptions = {},
): Promise<OcrResult> {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const status = getOcrStatus(env);
  if (!status.configured) {
    return {
      ok: false,
      code: "not_configured",
      message: "OCR is not configured. Set OCR_API_URL and OCR_API_KEY to enable it.",
    };
  }

  const imageUrl = input.imageUrl?.trim() ?? "";
  const imageBase64 = input.imageBase64?.trim() ?? "";
  if (!imageUrl && !imageBase64) {
    return {
      ok: false,
      code: "invalid_input",
      message: "Provide an imageUrl or imageBase64 value.",
    };
  }
  if (imageUrl && !/^https?:\/\/\S+$/i.test(imageUrl)) {
    return { ok: false, code: "invalid_input", message: "imageUrl must start with http:// or https://." };
  }

  let response: Response;
  try {
    response = await fetchImpl(env.OCR_API_URL as string, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OCR_API_KEY as string}`,
      },
      body: JSON.stringify({
        imageUrl: imageUrl || undefined,
        imageBase64: imageBase64 || undefined,
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, code: "provider_error", message: "The OCR service could not be reached." };
  }
  if (!response.ok) {
    return {
      ok: false,
      code: "provider_error",
      message: `The OCR service returned HTTP ${response.status}.`,
    };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, code: "provider_error", message: "The OCR service returned invalid JSON." };
  }

  let text = "";
  if (body && typeof body === "object") {
    const record = body as { text?: unknown; blocks?: unknown };
    if (typeof record.text === "string") {
      text = record.text;
    } else if (Array.isArray(record.blocks)) {
      text = record.blocks
        .map((block) =>
          block && typeof block === "object" && typeof (block as { text?: unknown }).text === "string"
            ? ((block as { text: string }).text)
            : "",
        )
        .filter(Boolean)
        .join("\n");
    }
  }
  text = text.trim();
  if (!text) {
    return { ok: false, code: "provider_error", message: "The OCR service returned no text." };
  }
  return { ok: true, provider: status.provider ?? "OCR service", text };
}
