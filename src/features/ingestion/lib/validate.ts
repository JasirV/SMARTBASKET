import type { ProductUnit } from "../../../lib/product-units";
import type {
  FlyerStatus,
  ImportDataset,
  NormalizedFlyer,
  NormalizedOffer,
  NormalizedPrice,
  NormalizedProduct,
  ProductReference,
  ValidationIssue,
} from "../types";
import {
  cleanDisplayText,
  normalizeQuantityUnit,
  parseBoolean,
  parseDateValue,
  parsePrice,
  parseSize,
  roundQuantity,
} from "./normalize";

/**
 * Step 2 (validate input), step 3 (normalize product names), and step 4
 * (normalize units) of the import pipeline.
 */

export const REQUIRED_COLUMNS: Record<ImportDataset, string[]> = {
  products: ["name_en"],
  prices: ["supermarket_slug", "price", "source_reference"],
  offers: [
    "supermarket_slug",
    "offer_price",
    "valid_from",
    "valid_to",
    "source_reference",
  ],
  flyers: [
    "supermarket_slug",
    "title_en",
    "valid_from",
    "valid_to",
    "source_reference",
  ],
};

/** Columns offered as download templates and manual-entry placeholders. */
export const COLUMN_TEMPLATES: Record<ImportDataset, string> = {
  products:
    "barcode,slug,name_en,name_ar,brand,category_slug,size,description_en,image_url",
  prices:
    "supermarket_slug,branch_slug,product_barcode,product_slug,product_name_en,product_size,price,currency,in_stock,source_reference,source_url,verified_at,notes",
  offers:
    "supermarket_slug,branch_slug,product_barcode,product_slug,product_name_en,product_size,flyer_title_en,title_en,title_ar,offer_price,regular_price,currency,valid_from,valid_to,is_active,source_reference,source_url,verified_at",
  flyers:
    "supermarket_slug,title_en,title_ar,description_en,description_ar,status,valid_from,valid_to,cover_image_url,source_reference,source_url",
};

const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const BARCODE_REGEX = /^[0-9]{8,14}$/;
const MAX_PRICE = 99_999.99;

function field(raw: Record<string, string>, key: string): string {
  return (raw[key] ?? "").trim();
}

function addIssue(
  issues: ValidationIssue[],
  row: number,
  code: string,
  message: string,
  options: { field?: string; severity?: "error" | "warning" } = {},
): void {
  issues.push({
    row,
    field: options.field,
    code,
    message,
    severity: options.severity ?? "error",
  });
}

function hasErrors(issues: ValidationIssue[]): boolean {
  return issues.some((issue) => issue.severity === "error");
}

/** Checks that the header row has the required columns for the dataset. */
export function validateHeaders(
  dataset: ImportDataset,
  headers: string[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const present = new Set(headers);
  for (const column of REQUIRED_COLUMNS[dataset]) {
    if (!present.has(column)) {
      issues.push({
        row: 1,
        field: column,
        code: "missing_column",
        message: `Missing required column "${column}".`,
        severity: "error",
      });
    }
  }

  if (dataset === "products") {
    const hasSize = present.has("size");
    const hasUnitQuantity = present.has("unit") && present.has("quantity");
    if (!hasSize && !hasUnitQuantity) {
      issues.push({
        row: 1,
        field: "size",
        code: "missing_column",
        message: 'Missing required column "size" (or both "unit" and "quantity").',
        severity: "error",
      });
    }
  }

  if (dataset === "prices" || dataset === "offers") {
    const hasReference =
      present.has("product_barcode") ||
      present.has("product_slug") ||
      present.has("product_name_en");
    if (!hasReference) {
      issues.push({
        row: 1,
        code: "missing_column",
        message:
          'Missing a product reference column: "product_barcode", "product_slug", or "product_name_en".',
        severity: "error",
      });
    }
  }
  return issues;
}

function parseText(
  raw: Record<string, string>,
  key: string,
  options: {
    row: number;
    fieldName?: string;
    label: string;
    required?: boolean;
    maxLength?: number;
    issues: ValidationIssue[];
  },
): string | null {
  const value = cleanDisplayText(field(raw, key));
  if (!value) {
    if (options.required) {
      addIssue(
        options.issues,
        options.row,
        "required_field",
        `${options.label} is required.`,
        { field: options.fieldName ?? key },
      );
    }
    return null;
  }
  if (options.maxLength && value.length > options.maxLength) {
    addIssue(
      options.issues,
      options.row,
      "too_long",
      `${options.label} must be at most ${options.maxLength} characters.`,
      { field: options.fieldName ?? key },
    );
    return null;
  }
  return value;
}

function parseHttpUrl(
  raw: Record<string, string>,
  key: string,
  row: number,
  label: string,
  issues: ValidationIssue[],
): string | null {
  const value = field(raw, key);
  if (!value) return null;
  if (!/^https?:\/\/[^\s]+$/i.test(value) || value.length > 2000) {
    addIssue(issues, row, "invalid_url", `${label} must start with http:// or https://.`, {
      field: key,
    });
    return null;
  }
  return value;
}

function parseCurrency(
  raw: Record<string, string>,
  row: number,
  issues: ValidationIssue[],
): "AED" | null {
  const value = cleanDisplayText(field(raw, "currency")).toUpperCase();
  if (!value) return "AED";
  if (value !== "AED") {
    addIssue(issues, row, "currency_not_supported", "Only AED prices are supported.", {
      field: "currency",
    });
    return null;
  }
  return "AED";
}

function parsePriceField(
  raw: Record<string, string>,
  key: string,
  row: number,
  label: string,
  issues: ValidationIssue[],
  options: { required: boolean; zeroWarning?: boolean },
): number | null {
  const text = field(raw, key);
  if (!text) {
    if (options.required) {
      addIssue(issues, row, "required_field", `${label} is required.`, { field: key });
    }
    return null;
  }
  const value = parsePrice(text);
  if (value === null) {
    addIssue(issues, row, "invalid_price", `${label} is not a valid number.`, {
      field: key,
    });
    return null;
  }
  if (value < 0) {
    addIssue(issues, row, "price_negative", `${label} cannot be negative.`, {
      field: key,
    });
    return null;
  }
  if (value > MAX_PRICE) {
    addIssue(issues, row, "price_too_high", `${label} is above the allowed maximum.`, {
      field: key,
    });
    return null;
  }
  if (value === 0) {
    addIssue(issues, row, "price_zero", `${label} is 0. Check this value.`, {
      field: key,
      severity: "warning",
    });
  } else if (value > 1000) {
    addIssue(issues, row, "price_high", `${label} is above 1000 AED. Check this value.`, {
      field: key,
      severity: "warning",
    });
  }
  return value;
}

function parseProductReference(
  raw: Record<string, string>,
  row: number,
  issues: ValidationIssue[],
): ProductReference | null {
  let barcode = field(raw, "product_barcode").replace(/[\s-]/g, "");
  if (barcode && !BARCODE_REGEX.test(barcode)) {
    addIssue(issues, row, "invalid_barcode", "Product barcode must be 8 to 14 digits.", {
      field: "product_barcode",
    });
    barcode = "";
  }
  const slug = field(raw, "product_slug").toLowerCase() || null;
  const nameEn = cleanDisplayText(field(raw, "product_name_en")) || null;
  const brand = cleanDisplayText(field(raw, "product_brand")) || null;

  let unit: ProductUnit | null = null;
  let quantity: number | null = null;
  const sizeText = field(raw, "product_size");
  if (sizeText) {
    const parsedSize = parseSize(sizeText);
    if (!parsedSize) {
      addIssue(issues, row, "invalid_product_size", 'Product size must look like "500 g" or "1 L".', {
        field: "product_size",
      });
    } else {
      unit = parsedSize.unit;
      quantity = parsedSize.quantity;
    }
  }

  if (!barcode && !slug && !nameEn) {
    addIssue(
      issues,
      row,
      "product_reference_missing",
      "Provide product_barcode, product_slug, or product_name_en.",
    );
    return null;
  }
  return {
    barcode: barcode || null,
    slug,
    nameEn,
    brand,
    unit,
    quantity,
  };
}

function parseSourceAttribution(
  raw: Record<string, string>,
  row: number,
  now: Date,
  issues: ValidationIssue[],
): { sourceReference: string; sourceUrl: string | null; verifiedAt: string | null } | null {
  const sourceReference = parseText(raw, "source_reference", {
    row,
    label: "source_reference",
    required: true,
    maxLength: 300,
    issues,
  });
  const sourceUrl = parseHttpUrl(raw, "source_url", row, "source_url", issues);
  const verifiedRaw = field(raw, "verified_at");
  let verifiedAt: string | null = null;
  if (verifiedRaw) {
    verifiedAt = parseDateValue(verifiedRaw, "instant");
    if (!verifiedAt) {
      addIssue(issues, row, "invalid_verified_at", "verified_at is not a valid date or timestamp.", {
        field: "verified_at",
      });
    } else if (Date.parse(verifiedAt) > now.getTime() + 24 * 60 * 60 * 1000) {
      addIssue(issues, row, "verified_at_future", "verified_at is in the future.", {
        field: "verified_at",
        severity: "warning",
      });
    }
  }
  if (!sourceReference) return null;
  return { sourceReference, sourceUrl, verifiedAt };
}

function parseDateWindow(
  raw: Record<string, string>,
  row: number,
  now: Date,
  issues: ValidationIssue[],
  options: { expiredCode: string; expiredMessage: string },
): { validFrom: string; validTo: string } | null {
  const fromRaw = field(raw, "valid_from");
  const toRaw = field(raw, "valid_to");
  let validFrom: string | null = null;
  let validTo: string | null = null;
  if (!fromRaw) {
    addIssue(issues, row, "required_field", "valid_from is required.", { field: "valid_from" });
  } else {
    validFrom = parseDateValue(fromRaw, "from");
    if (!validFrom) {
      addIssue(issues, row, "invalid_date", "valid_from is not a valid date.", {
        field: "valid_from",
      });
    }
  }
  if (!toRaw) {
    addIssue(issues, row, "required_field", "valid_to is required.", { field: "valid_to" });
  } else {
    validTo = parseDateValue(toRaw, "to");
    if (!validTo) {
      addIssue(issues, row, "invalid_date", "valid_to is not a valid date.", {
        field: "valid_to",
      });
    }
  }
  if (!validFrom || !validTo) return null;
  if (Date.parse(validTo) <= Date.parse(validFrom)) {
    addIssue(issues, row, "invalid_date_range", "valid_to must be after valid_from.", {
      field: "valid_to",
    });
    return null;
  }
  const days = (Date.parse(validTo) - Date.parse(validFrom)) / 86_400_000;
  if (days > 366) {
    addIssue(issues, row, "long_validity_window", "The validity window is longer than one year.", {
      field: "valid_to",
      severity: "warning",
    });
  }
  if (Date.parse(validTo) < now.getTime()) {
    addIssue(issues, row, options.expiredCode, options.expiredMessage, {
      field: "valid_to",
      severity: "warning",
    });
  }
  return { validFrom, validTo };
}

/* -------------------------------------------------------------------------- */
/* Products                                                                   */
/* -------------------------------------------------------------------------- */

export interface RowValidationResult<T> {
  data: T | null;
  issues: ValidationIssue[];
}

export function validateProductRow(
  raw: Record<string, string>,
  row: number,
): RowValidationResult<NormalizedProduct> {
  const issues: ValidationIssue[] = [];
  const nameEn = parseText(raw, "name_en", {
    row,
    label: "name_en",
    required: true,
    maxLength: 160,
    issues,
  });
  let nameAr = parseText(raw, "name_ar", {
    row,
    label: "name_ar",
    maxLength: 160,
    issues,
  });
  if (nameEn && !nameAr) {
    nameAr = nameEn;
    addIssue(issues, row, "name_ar_missing", "name_ar is empty. Using name_en.", {
      field: "name_ar",
      severity: "warning",
    });
  }

  const brand = parseText(raw, "brand", {
    row,
    label: "brand",
    maxLength: 80,
    issues,
  });

  let barcode = field(raw, "barcode").replace(/[\s-]/g, "");
  if (barcode && !BARCODE_REGEX.test(barcode)) {
    addIssue(issues, row, "invalid_barcode", "Barcode must be 8 to 14 digits.", {
      field: "barcode",
    });
    barcode = "";
  }

  let slug = field(raw, "slug").toLowerCase();
  if (slug && !SLUG_REGEX.test(slug)) {
    addIssue(
      issues,
      row,
      "invalid_slug",
      "Slug must use lowercase letters, digits, and single hyphens.",
      { field: "slug" },
    );
    slug = "";
  }

  const categorySlug = field(raw, "category_slug").toLowerCase() || null;

  let unit: ProductUnit | null = null;
  let quantity: number | null = null;
  const unitCell = field(raw, "unit");
  const quantityCell = field(raw, "quantity");
  if (unitCell || quantityCell) {
    if (!unitCell || !quantityCell) {
      addIssue(issues, row, "invalid_size", "Provide both unit and quantity, or use size.", {
        field: "size",
      });
    } else {
      const parsed = normalizeQuantityUnit(quantityCell, unitCell);
      if (!parsed) {
        addIssue(issues, row, "invalid_size", "Unit or quantity is not valid.", {
          field: "unit",
        });
      } else {
        unit = parsed.unit;
        quantity = parsed.quantity;
      }
    }
  } else {
    const sizeCell = field(raw, "size");
    if (!sizeCell) {
      addIssue(issues, row, "required_field", 'size is required (for example "500 g" or "1 L").', {
        field: "size",
      });
    } else {
      const parsed = parseSize(sizeCell);
      if (!parsed) {
        addIssue(issues, row, "invalid_size", 'size must look like "500 g", "1 L", or "30 pcs".', {
          field: "size",
        });
      } else {
        unit = parsed.unit;
        quantity = parsed.quantity;
      }
    }
  }
  if (quantity !== null && quantity <= 0) {
    addIssue(issues, row, "invalid_quantity", "Quantity must be greater than zero.", {
      field: "quantity",
    });
  }

  const descriptionEn = parseText(raw, "description_en", {
    row,
    label: "description_en",
    maxLength: 2000,
    issues,
  });
  const descriptionAr = parseText(raw, "description_ar", {
    row,
    label: "description_ar",
    maxLength: 2000,
    issues,
  });
  const imageUrl = parseHttpUrl(raw, "image_url", row, "image_url", issues);

  if (hasErrors(issues) || !nameEn || !nameAr || !unit || quantity === null) {
    return { data: null, issues };
  }

  return {
    data: {
      barcode: barcode || null,
      slug: slug || null,
      nameEn,
      nameAr,
      brand: brand || null,
      categorySlug,
      unit,
      quantity: roundQuantity(quantity),
      descriptionEn: descriptionEn || null,
      descriptionAr: descriptionAr || null,
      imageUrl: imageUrl || null,
    },
    issues,
  };
}

/* -------------------------------------------------------------------------- */
/* Prices                                                                     */
/* -------------------------------------------------------------------------- */

export function validatePriceRow(
  raw: Record<string, string>,
  row: number,
  now: Date,
): RowValidationResult<NormalizedPrice> {
  const issues: ValidationIssue[] = [];
  const supermarketSlug = field(raw, "supermarket_slug").toLowerCase();
  if (!supermarketSlug) {
    addIssue(issues, row, "required_field", "supermarket_slug is required.", {
      field: "supermarket_slug",
    });
  }
  const branchSlug = field(raw, "branch_slug").toLowerCase() || null;
  const productRef = parseProductReference(raw, row, issues);
  const price = parsePriceField(raw, "price", row, "price", issues, { required: true });
  const currency = parseCurrency(raw, row, issues);
  const inStockRaw = field(raw, "in_stock");
  const inStockParsed = inStockRaw ? parseBoolean(inStockRaw) : true;
  if (inStockParsed === null) {
    addIssue(issues, row, "invalid_boolean", "in_stock must be true or false.", {
      field: "in_stock",
    });
  }
  const attribution = parseSourceAttribution(raw, row, now, issues);
  const notes = parseText(raw, "notes", { row, label: "notes", maxLength: 500, issues });

  if (
    hasErrors(issues) ||
    !supermarketSlug ||
    !productRef ||
    price === null ||
    !currency ||
    inStockParsed === null ||
    !attribution
  ) {
    return { data: null, issues };
  }

  return {
    data: {
      supermarketSlug,
      branchSlug,
      productRef,
      price,
      currency,
      isInStock: inStockParsed,
      notes: notes || null,
      sourceReference: attribution.sourceReference,
      sourceUrl: attribution.sourceUrl,
      verifiedAt: attribution.verifiedAt,
    },
    issues,
  };
}

/* -------------------------------------------------------------------------- */
/* Offers                                                                     */
/* -------------------------------------------------------------------------- */

export function validateOfferRow(
  raw: Record<string, string>,
  row: number,
  now: Date,
): RowValidationResult<NormalizedOffer> {
  const issues: ValidationIssue[] = [];
  const supermarketSlug = field(raw, "supermarket_slug").toLowerCase();
  if (!supermarketSlug) {
    addIssue(issues, row, "required_field", "supermarket_slug is required.", {
      field: "supermarket_slug",
    });
  }
  const branchSlug = field(raw, "branch_slug").toLowerCase() || null;
  const productRef = parseProductReference(raw, row, issues);
  const offerPrice = parsePriceField(raw, "offer_price", row, "offer_price", issues, {
    required: true,
  });
  const regularPriceRaw = field(raw, "regular_price");
  let regularPrice: number | null = null;
  if (regularPriceRaw) {
    regularPrice = parsePriceField(raw, "regular_price", row, "regular_price", issues, {
      required: false,
    });
  }
  if (offerPrice !== null && regularPrice !== null && regularPrice <= offerPrice) {
    addIssue(
      issues,
      row,
      "regular_price_not_higher",
      "regular_price must be higher than offer_price.",
      { field: "regular_price" },
    );
  }
  const currency = parseCurrency(raw, row, issues);
  const dates = parseDateWindow(raw, row, now, issues, {
    expiredCode: "offer_expired",
    expiredMessage: "This offer has already expired. It will not show as an active offer.",
  });

  const isActiveRaw = field(raw, "is_active");
  const isActive = isActiveRaw ? parseBoolean(isActiveRaw) : true;
  if (isActive === null) {
    addIssue(issues, row, "invalid_boolean", "is_active must be true or false.", {
      field: "is_active",
    });
  }

  const titleEn = parseText(raw, "title_en", { row, label: "title_en", maxLength: 160, issues });
  const titleAr = parseText(raw, "title_ar", { row, label: "title_ar", maxLength: 160, issues });
  const flyerTitleEn = cleanDisplayText(field(raw, "flyer_title_en")) || null;
  const attribution = parseSourceAttribution(raw, row, now, issues);

  if (
    hasErrors(issues) ||
    !supermarketSlug ||
    !productRef ||
    offerPrice === null ||
    !currency ||
    !dates ||
    isActive === null ||
    !attribution
  ) {
    return { data: null, issues };
  }

  return {
    data: {
      supermarketSlug,
      branchSlug,
      productRef,
      flyerTitleEn,
      titleEn: titleEn || null,
      titleAr: titleAr || null,
      offerPrice,
      regularPrice,
      currency,
      validFrom: dates.validFrom,
      validTo: dates.validTo,
      isActive,
      sourceReference: attribution.sourceReference,
      sourceUrl: attribution.sourceUrl,
      verifiedAt: attribution.verifiedAt,
    },
    issues,
  };
}

/* -------------------------------------------------------------------------- */
/* Flyers                                                                     */
/* -------------------------------------------------------------------------- */

export function validateFlyerRow(
  raw: Record<string, string>,
  row: number,
  now: Date,
): RowValidationResult<NormalizedFlyer> {
  const issues: ValidationIssue[] = [];
  const supermarketSlug = field(raw, "supermarket_slug").toLowerCase();
  if (!supermarketSlug) {
    addIssue(issues, row, "required_field", "supermarket_slug is required.", {
      field: "supermarket_slug",
    });
  }
  const titleEn = parseText(raw, "title_en", {
    row,
    label: "title_en",
    required: true,
    maxLength: 160,
    issues,
  });
  let titleAr = parseText(raw, "title_ar", { row, label: "title_ar", maxLength: 160, issues });
  if (titleEn && !titleAr) {
    titleAr = titleEn;
    addIssue(issues, row, "title_ar_missing", "title_ar is empty. Using title_en.", {
      field: "title_ar",
      severity: "warning",
    });
  }
  const descriptionEn = parseText(raw, "description_en", {
    row,
    label: "description_en",
    maxLength: 2000,
    issues,
  });
  const descriptionAr = parseText(raw, "description_ar", {
    row,
    label: "description_ar",
    maxLength: 2000,
    issues,
  });

  const statusRaw = field(raw, "status").toLowerCase();
  let status: FlyerStatus = "draft";
  if (statusRaw) {
    if (statusRaw === "draft" || statusRaw === "published" || statusRaw === "archived") {
      status = statusRaw;
    } else {
      addIssue(issues, row, "invalid_status", "status must be draft, published, or archived.", {
        field: "status",
      });
    }
  }
  const dates = parseDateWindow(raw, row, now, issues, {
    expiredCode: "flyer_expired",
    expiredMessage: "This flyer has already expired. Published expired flyers are hidden from the public.",
  });
  const coverImageUrl = parseHttpUrl(raw, "cover_image_url", row, "cover_image_url", issues);
  const attribution = parseSourceAttribution(raw, row, now, issues);

  if (
    hasErrors(issues) ||
    !supermarketSlug ||
    !titleEn ||
    !titleAr ||
    !dates ||
    !attribution
  ) {
    return { data: null, issues };
  }

  return {
    data: {
      supermarketSlug,
      titleEn,
      titleAr,
      descriptionEn: descriptionEn || null,
      descriptionAr: descriptionAr || null,
      status,
      validFrom: dates.validFrom,
      validTo: dates.validTo,
      coverImageUrl: coverImageUrl || null,
      sourceReference: attribution.sourceReference,
      sourceUrl: attribution.sourceUrl,
    },
    issues,
  };
}
