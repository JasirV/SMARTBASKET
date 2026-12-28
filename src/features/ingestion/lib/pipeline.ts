import {
  MAX_IMPORT_ROWS,
  type ExistingCatalog,
  type ExistingFlyer,
  type ExistingOffer,
  type ExistingPrice,
  type ExistingProduct,
  type FreshnessInfo,
  type ImportDataset,
  type ImportPayload,
  type ImportPreview,
  type ImportSummary,
  type NormalizedFlyer,
  type NormalizedProduct,
  type PreviewRecord,
  type ProductReference,
  type RawRow,
  type ResolvedRefs,
  type ValidationIssue,
} from "../types";
import {
  nameBrandKey,
  normalizeNameKey,
  productIdentityKey,
  roundQuantity,
  sameTimestamp,
  slugify,
} from "./normalize";
import {
  validateFlyerRow,
  validateHeaders,
  validateOfferRow,
  validatePriceRow,
  validateProductRow,
} from "./validate";

/**
 * The 12-step import pipeline:
 *  1. receive data (payload)
 *  2. validate input (headers + row validation)
 *  3. normalize product names (normalizeNameKey / slugify)
 *  4. normalize units (parseSize / normalizeQuantityUnit)
 *  5. detect duplicate products/rows in the file
 *  6. match products to existing records (barcode, slug, name + size)
 *  7. validate prices
 *  8. validate offer dates
 *  9. record source attribution and freshness
 * 10. save data (handled by executeImport + ImportWriter)
 * 11. update search index (PostgreSQL expression indexes update on save)
 * 12. record import results (executeImport + ImportJobStore)
 *
 * This module covers steps 1-9 as a pure function. It does not touch the
 * network or the database, so previews and tests use the same rules.
 */

export interface RunImportOptions {
  payload: ImportPayload;
  existing: ExistingCatalog;
  source?: { id: string | null; name: string | null };
  now?: Date;
}

export const SEARCH_INDEX_INFO = {
  provider: "postgres" as const,
  action: "automatic" as const,
  note: "Product search uses PostgreSQL expression indexes and updates automatically when rows are saved.",
};

const CHAIN_SCOPE = "chain";

function money(value: number): number {
  return Math.round(Number(value) * 100) / 100;
}

function makeFreshness(
  source: { id: string | null; name: string | null },
  sourceReference: string,
  sourceUrl: string | null,
  lastUpdatedAt: string,
  verifiedAt: string | null,
  validTo: string | null,
): FreshnessInfo {
  return {
    sourceId: source.id,
    sourceName: source.name,
    sourceReference,
    sourceUrl,
    lastUpdatedAt,
    verifiedAt,
    validTo,
  };
}

function failedRecord(
  row: RawRow,
  issues: ValidationIssue[],
  summary: string,
  resolved: ResolvedRefs = {},
): PreviewRecord {
  return {
    rowNumber: row.rowNumber,
    action: "failed",
    matchedBy: null,
    summary,
    issues,
    data: null,
    targetId: null,
    resolved,
    freshness: null,
    raw: row.values,
  };
}

function summarize(records: PreviewRecord[]): ImportSummary {
  const summary: ImportSummary = {
    total: records.length,
    create: 0,
    update: 0,
    unchanged: 0,
    skipped: 0,
    failed: 0,
    warnings: 0,
  };
  for (const record of records) {
    summary[record.action] += 1;
    summary.warnings += record.issues.filter((issue) => issue.severity === "warning").length;
  }
  return summary;
}

function emptyPreview(
  dataset: ImportDataset,
  headers: string[],
  source: { id: string | null; name: string | null },
  generatedAt: string,
  fatalErrors: ValidationIssue[],
): ImportPreview {
  return {
    dataset,
    headers,
    generatedAt,
    source,
    fatalErrors,
    summary: { total: 0, create: 0, update: 0, unchanged: 0, skipped: 0, failed: 0, warnings: 0 },
    records: [],
    searchIndex: SEARCH_INDEX_INFO,
  };
}

export function runImportPipeline(options: RunImportOptions): ImportPreview {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const source = options.source ?? { id: null, name: null };
  const { payload, existing } = options;

  // Step 2: file-level validation.
  const fatalErrors = validateHeaders(payload.dataset, payload.headers);
  if (payload.rows.length === 0) {
    fatalErrors.push({
      row: 0,
      code: "no_rows",
      severity: "error",
      message: "The file has no data rows.",
    });
  }
  if (payload.rows.length > MAX_IMPORT_ROWS) {
    fatalErrors.push({
      row: 0,
      code: "too_many_rows",
      severity: "error",
      message: `The file has more than ${MAX_IMPORT_ROWS} rows. Split it into smaller files.`,
    });
  }
  if (fatalErrors.some((issue) => issue.severity === "error")) {
    return emptyPreview(payload.dataset, payload.headers, source, nowIso, fatalErrors);
  }

  let records: PreviewRecord[];
  switch (payload.dataset) {
    case "products":
      records = processProducts(payload, existing);
      break;
    case "prices":
      records = processPrices(payload, existing, source, nowIso, now);
      break;
    case "offers":
      records = processOffers(payload, existing, source, nowIso, now);
      break;
    case "flyers":
      records = processFlyers(payload, existing, source, nowIso);
      break;
  }

  return {
    dataset: payload.dataset,
    headers: payload.headers,
    generatedAt: nowIso,
    source,
    fatalErrors,
    summary: summarize(records),
    records,
    searchIndex: SEARCH_INDEX_INFO,
  };
}

/* -------------------------------------------------------------------------- */
/* Products                                                                   */
/* -------------------------------------------------------------------------- */

function processProducts(
  payload: ImportPayload,
  existing: ExistingCatalog,
): PreviewRecord[] {
  const records: PreviewRecord[] = [];
  const categoryIdBySlug = new Map(existing.categories.map((category) => [category.slug, category.id]));
  const categorySlugById = new Map(existing.categories.map((category) => [category.id, category.slug]));

  const existingByBarcode = new Map<string, ExistingProduct>();
  const existingBySlug = new Map<string, ExistingProduct>();
  const existingByIdentity = new Map<string, ExistingProduct>();
  const takenSlugs = new Set<string>();

  for (const product of existing.products) {
    takenSlugs.add(product.slug);
    existingBySlug.set(product.slug, product);
    if (product.barcode) existingByBarcode.set(product.barcode, product);
    const identity = productIdentityKey(
      product.nameEn,
      product.brand,
      product.unit,
      Number(product.quantity),
    );
    if (!existingByIdentity.has(identity)) existingByIdentity.set(identity, product);
  }

  const seen = new Map<string, number>();

  for (const row of payload.rows) {
    const validation = validateProductRow(row.values, row.rowNumber);
    const issues = [...validation.issues];
    const data = validation.data;

    if (!data || issues.some((issue) => issue.severity === "error")) {
      records.push(failedRecord(row, issues, "Product row has validation errors."));
      continue;
    }

    // Match category slug to an existing category.
    let categoryId: string | null = null;
    if (data.categorySlug) {
      const found = categoryIdBySlug.get(data.categorySlug);
      if (!found) {
        issues.push({
          row: row.rowNumber,
          field: "category_slug",
          code: "unknown_category",
          message: `No category matches slug "${data.categorySlug}".`,
          severity: "error",
        });
        records.push(failedRecord(row, issues, "Product row has validation errors."));
        continue;
      }
      categoryId = found;
    }

    // Step 5: duplicate detection inside the file.
    const identity = productIdentityKey(data.nameEn, data.brand, data.unit, data.quantity);
    const duplicateKey = data.barcode ? `barcode:${data.barcode}` : `identity:${identity}`;
    const firstRow = seen.get(duplicateKey);
    if (firstRow !== undefined) {
      issues.push({
        row: row.rowNumber,
        code: "duplicate_in_file",
        message: `Duplicate of row ${firstRow}. This row is skipped.`,
        severity: "warning",
      });
      records.push({
        rowNumber: row.rowNumber,
        action: "skipped",
        matchedBy: null,
        summary: "Duplicate product row skipped.",
        issues,
        data,
        targetId: null,
        resolved: { categoryId },
        freshness: null,
        raw: row.values,
      });
      continue;
    }
    seen.set(duplicateKey, row.rowNumber);

    // Step 6: match to an existing product (barcode, slug, then name + size).
    let matched: ExistingProduct | undefined;
    let matchedBy: string | null = null;
    if (data.barcode && existingByBarcode.has(data.barcode)) {
      matched = existingByBarcode.get(data.barcode);
      matchedBy = "barcode";
    }
    if (!matched && data.slug && existingBySlug.has(data.slug)) {
      matched = existingBySlug.get(data.slug);
      matchedBy = "slug";
    }
    if (!matched && existingByIdentity.has(identity)) {
      matched = existingByIdentity.get(identity);
      matchedBy = "name_key";
    }

    if (matched) {
      if (
        data.slug &&
        data.slug !== matched.slug &&
        takenSlugs.has(data.slug) &&
        existingBySlug.get(data.slug)?.id !== matched.id
      ) {
        issues.push({
          row: row.rowNumber,
          field: "slug",
          code: "slug_conflict",
          message: `Slug "${data.slug}" is already used by another product.`,
          severity: "error",
        });
        records.push(failedRecord(row, issues, "Product row has validation errors."));
        continue;
      }

      const finalSlug = data.slug ?? matched.slug;
      const effectiveCategoryId = data.categorySlug ? categoryId : (matched.categoryId ?? null);
      const merged: NormalizedProduct = {
        ...data,
        slug: finalSlug,
        // Empty optional cells keep the existing value on update.
        brand: data.brand ?? matched.brand ?? null,
        barcode: data.barcode ?? matched.barcode ?? null,
        categorySlug:
          data.categorySlug ??
          (matched.categoryId ? (categorySlugById.get(matched.categoryId) ?? null) : null),
        descriptionEn: data.descriptionEn ?? matched.descriptionEn ?? null,
        descriptionAr: data.descriptionAr ?? matched.descriptionAr ?? null,
        imageUrl: data.imageUrl ?? matched.imageUrl ?? null,
      };

      const changed =
        finalSlug !== matched.slug ||
        merged.nameEn !== matched.nameEn ||
        merged.nameAr !== matched.nameAr ||
        (merged.brand ?? null) !== (matched.brand ?? null) ||
        (merged.barcode ?? null) !== (matched.barcode ?? null) ||
        effectiveCategoryId !== (matched.categoryId ?? null) ||
        merged.unit !== matched.unit ||
        roundQuantity(merged.quantity) !== roundQuantity(Number(matched.quantity)) ||
        (merged.descriptionEn ?? null) !== (matched.descriptionEn ?? null) ||
        (merged.descriptionAr ?? null) !== (matched.descriptionAr ?? null) ||
        (merged.imageUrl ?? null) !== (matched.imageUrl ?? null);

      if (changed) {
        if (finalSlug !== matched.slug) {
          takenSlugs.delete(matched.slug);
          takenSlugs.add(finalSlug);
          existingBySlug.delete(matched.slug);
          existingBySlug.set(finalSlug, matched);
        }
      }

      records.push({
        rowNumber: row.rowNumber,
        action: changed ? "update" : "unchanged",
        matchedBy,
        summary: changed
          ? `Update product "${merged.nameEn}" (${finalSlug})`
          : `No changes for product "${merged.nameEn}"`,
        issues,
        data: merged,
        targetId: matched.id,
        resolved: { categoryId: effectiveCategoryId, productId: matched.id },
        freshness: null,
        raw: row.values,
      });
      continue;
    }

    // Step 6 (continued): create a new product with a unique slug.
    if (data.slug && takenSlugs.has(data.slug)) {
      issues.push({
        row: row.rowNumber,
        field: "slug",
        code: "slug_conflict",
        message: `Slug "${data.slug}" is already used by another product.`,
        severity: "error",
      });
      records.push(failedRecord(row, issues, "Product row has validation errors."));
      continue;
    }
    const baseSlug = data.slug ?? (slugify(data.nameEn) || "product");
    let finalSlug = baseSlug;
    if (!data.slug) {
      let suffix = 2;
      while (takenSlugs.has(finalSlug)) {
        finalSlug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }
    }
    takenSlugs.add(finalSlug);
    const created: NormalizedProduct = { ...data, slug: finalSlug };
    records.push({
      rowNumber: row.rowNumber,
      action: "create",
      matchedBy: null,
      summary: `Create product "${created.nameEn}" (${finalSlug})`,
      issues,
      data: created,
      targetId: null,
      resolved: { categoryId },
      freshness: null,
      raw: row.values,
    });
  }

  return records;
}

/* -------------------------------------------------------------------------- */
/* Shared lookups for prices, offers, and flyers                               */
/* -------------------------------------------------------------------------- */

interface ProductResolver {
  resolve(ref: ProductReference, row: number, issues: ValidationIssue[]): ExistingProduct | null;
}

function createProductResolver(existing: ExistingCatalog): ProductResolver {
  const byBarcode = new Map<string, ExistingProduct>();
  const bySlug = new Map<string, ExistingProduct>();
  const byIdentity = new Map<string, ExistingProduct>();
  const byNameAll = new Map<string, ExistingProduct[]>();
  const byNameBrand = new Map<string, ExistingProduct[]>();
  for (const product of existing.products) {
    if (product.barcode) byBarcode.set(product.barcode, product);
    bySlug.set(product.slug, product);
    const identity = productIdentityKey(
      product.nameEn,
      product.brand,
      product.unit,
      Number(product.quantity),
    );
    if (!byIdentity.has(identity)) byIdentity.set(identity, product);
    const nameKey = normalizeNameKey(product.nameEn);
    byNameAll.set(nameKey, [...(byNameAll.get(nameKey) ?? []), product]);
    const nbKey = nameBrandKey(product.nameEn, product.brand);
    byNameBrand.set(nbKey, [...(byNameBrand.get(nbKey) ?? []), product]);
  }

  return {
    resolve(ref, row, issues) {
      const notFound = (message: string, field: string) => {
        issues.push({ row, field, code: "product_not_found", message, severity: "error" });
        return null;
      };
      const ambiguous = (count: number) => {
        issues.push({
          row,
          field: "product_name_en",
          code: "ambiguous_product",
          message: `Product name matches ${count} products. Add product_barcode, product_slug, or product_size.`,
          severity: "error",
        });
        return null;
      };

      if (ref.barcode) {
        const product = byBarcode.get(ref.barcode);
        return product ?? notFound(`No product matches barcode "${ref.barcode}".`, "product_barcode");
      }
      if (ref.slug) {
        const product = bySlug.get(ref.slug);
        return product ?? notFound(`No product matches slug "${ref.slug}".`, "product_slug");
      }
      if (ref.nameEn) {
        const exactIdentity =
          ref.unit && ref.quantity !== null
            ? byIdentity.get(productIdentityKey(ref.nameEn, ref.brand ?? "", ref.unit, ref.quantity))
            : undefined;
        let candidates: ExistingProduct[];
        if (ref.brand && ref.unit && ref.quantity !== null) {
          candidates = exactIdentity ? [exactIdentity] : [];
        } else {
          candidates = ref.brand
            ? (byNameBrand.get(nameBrandKey(ref.nameEn, ref.brand)) ?? [])
            : (byNameAll.get(normalizeNameKey(ref.nameEn)) ?? []);
          if (ref.unit && ref.quantity !== null) {
            candidates = candidates.filter(
              (product) =>
                product.unit === ref.unit &&
                roundQuantity(Number(product.quantity)) === roundQuantity(ref.quantity as number),
            );
          }
        }
        if (candidates.length === 0) {
          return notFound(`No product matches name "${ref.nameEn}".`, "product_name_en");
        }
        if (candidates.length > 1) return ambiguous(candidates.length);
        return candidates[0];
      }
      return notFound("Provide product_barcode, product_slug, or product_name_en.", "product_name_en");
    },
  };
}

interface StoreLookup {
  supermarketsBySlug: Map<string, ExistingCatalog["supermarkets"][number]>;
  branchesByKey: Map<string, ExistingCatalog["branches"][number]>;
}

function createStoreLookup(existing: ExistingCatalog): StoreLookup {
  const supermarketsBySlug = new Map(
    existing.supermarkets.map((store) => [store.slug, store]),
  );
  const branchesByKey = new Map<string, ExistingCatalog["branches"][number]>();
  for (const branch of existing.branches) {
    branchesByKey.set(`${branch.supermarketId}:${branch.slug}`, branch);
  }
  return { supermarketsBySlug, branchesByKey };
}

function resolveStoreBranch(
  row: RawRow,
  supermarketSlug: string,
  branchSlug: string | null,
  lookup: StoreLookup,
  issues: ValidationIssue[],
): { supermarketId: string; branchId: string | null; storeName: string } | null {
  const store = lookup.supermarketsBySlug.get(supermarketSlug);
  if (!store) {
    issues.push({
      row: row.rowNumber,
      field: "supermarket_slug",
      code: "unknown_supermarket",
      message: `No supermarket matches slug "${supermarketSlug}".`,
      severity: "error",
    });
    return null;
  }
  let branchId: string | null = null;
  if (branchSlug) {
    const branch = lookup.branchesByKey.get(`${store.id}:${branchSlug}`);
    if (!branch) {
      issues.push({
        row: row.rowNumber,
        field: "branch_slug",
        code: "unknown_branch",
        message: `No branch "${branchSlug}" exists for supermarket "${supermarketSlug}".`,
        severity: "error",
      });
      return null;
    }
    branchId = branch.id;
  }
  return {
    supermarketId: store.id,
    branchId,
    storeName: store.nameEn ?? store.slug,
  };
}

/* -------------------------------------------------------------------------- */
/* Prices                                                                     */
/* -------------------------------------------------------------------------- */

function processPrices(
  payload: ImportPayload,
  existing: ExistingCatalog,
  source: { id: string | null; name: string | null },
  nowIso: string,
  now: Date,
): PreviewRecord[] {
  const records: PreviewRecord[] = [];
  const resolver = createProductResolver(existing);
  const lookup = createStoreLookup(existing);
  const existingByScope = new Map<string, ExistingPrice>();
  for (const price of existing.prices) {
    existingByScope.set(
      `${price.productId}:${price.supermarketId}:${price.branchId ?? CHAIN_SCOPE}`,
      price,
    );
  }
  const seen = new Map<string, number>();

  for (const row of payload.rows) {
    const validation = validatePriceRow(row.values, row.rowNumber, now);
    const issues = [...validation.issues];
    if (!validation.data || issues.some((issue) => issue.severity === "error")) {
      records.push(failedRecord(row, issues, "Price row has validation errors."));
      continue;
    }
    const data = validation.data;

    // Step 6: match product, supermarket, and branch.
    const product = resolver.resolve(data.productRef, row.rowNumber, issues);
    const store = resolveStoreBranch(
      row,
      data.supermarketSlug,
      data.branchSlug,
      lookup,
      issues,
    );
    if (!product || !store) {
      records.push(failedRecord(row, issues, "Price row could not be matched.", {}));
      continue;
    }
    const resolved: ResolvedRefs = {
      productId: product.id,
      supermarketId: store.supermarketId,
      branchId: store.branchId,
    };
    const freshness = makeFreshness(
      source,
      data.sourceReference,
      data.sourceUrl,
      nowIso,
      data.verifiedAt,
      null,
    );

    // Step 5: duplicate row in the file for the same price scope.
    const scopeKey = `${product.id}:${store.supermarketId}:${store.branchId ?? CHAIN_SCOPE}`;
    const firstRow = seen.get(scopeKey);
    if (firstRow !== undefined) {
      issues.push({
        row: row.rowNumber,
        code: "duplicate_in_file",
        message: `Duplicate price scope of row ${firstRow}. This row is skipped.`,
        severity: "warning",
      });
      records.push({
        rowNumber: row.rowNumber,
        action: "skipped",
        matchedBy: null,
        summary: "Duplicate price row skipped.",
        issues,
        data,
        targetId: null,
        resolved,
        freshness,
        raw: row.values,
      });
      continue;
    }
    seen.set(scopeKey, row.rowNumber);

    const existingPrice = existingByScope.get(scopeKey);
    const unchanged =
      existingPrice !== undefined &&
      money(existingPrice.price) === money(data.price) &&
      existingPrice.isInStock === data.isInStock &&
      (existingPrice.sourceId ?? null) === (source.id ?? null) &&
      (existingPrice.sourceReference ?? null) === data.sourceReference &&
      sameTimestamp(existingPrice.verifiedAt, data.verifiedAt) &&
      (existingPrice.notes ?? null) === (data.notes ?? null);

    const scopeLabel = `${store.storeName}${data.branchSlug ? ` / ${data.branchSlug}` : ""}`;
    let action: PreviewRecord["action"];
    let summary: string;
    if (!existingPrice) {
      action = "create";
      summary = `Create price ${data.price.toFixed(2)} AED for "${product.nameEn}" at ${scopeLabel}`;
    } else if (unchanged) {
      action = "unchanged";
      summary = `Price unchanged for "${product.nameEn}" at ${scopeLabel}`;
    } else {
      action = "update";
      summary = `Update price to ${data.price.toFixed(2)} AED for "${product.nameEn}" at ${scopeLabel}`;
    }

    records.push({
      rowNumber: row.rowNumber,
      action,
      matchedBy: existingPrice ? "scope_key" : null,
      summary,
      issues,
      data,
      targetId: existingPrice?.id ?? null,
      resolved,
      freshness,
      raw: row.values,
    });
  }

  return records;
}

/* -------------------------------------------------------------------------- */
/* Offers                                                                     */
/* -------------------------------------------------------------------------- */

function offerKey(productId: string, supermarketId: string, branchId: string | null, validFrom: string, validTo: string): string {
  return `${productId}:${supermarketId}:${branchId ?? CHAIN_SCOPE}:${Date.parse(validFrom)}:${Date.parse(validTo)}`;
}

function processOffers(
  payload: ImportPayload,
  existing: ExistingCatalog,
  source: { id: string | null; name: string | null },
  nowIso: string,
  now: Date,
): PreviewRecord[] {
  const records: PreviewRecord[] = [];
  const resolver = createProductResolver(existing);
  const lookup = createStoreLookup(existing);
  const flyersByTitle = new Map<string, ExistingFlyer[]>();
  for (const flyer of existing.flyers) {
    const key = `${flyer.supermarketId}:${normalizeNameKey(flyer.titleEn)}`;
    flyersByTitle.set(key, [...(flyersByTitle.get(key) ?? []), flyer]);
  }
  const existingByKey = new Map<string, ExistingOffer>();
  for (const offer of existing.offers) {
    existingByKey.set(
      offerKey(offer.productId, offer.supermarketId, offer.branchId, offer.validFrom, offer.validTo),
      offer,
    );
  }
  const seen = new Map<string, number>();

  for (const row of payload.rows) {
    const validation = validateOfferRow(row.values, row.rowNumber, now);
    const issues = [...validation.issues];
    if (!validation.data || issues.some((issue) => issue.severity === "error")) {
      records.push(failedRecord(row, issues, "Offer row has validation errors."));
      continue;
    }
    const data = validation.data;

    const product = resolver.resolve(data.productRef, row.rowNumber, issues);
    const store = resolveStoreBranch(
      row,
      data.supermarketSlug,
      data.branchSlug,
      lookup,
      issues,
    );
    if (!product || !store) {
      records.push(failedRecord(row, issues, "Offer row could not be matched.", {}));
      continue;
    }

    const key = offerKey(
      product.id,
      store.supermarketId,
      store.branchId,
      data.validFrom,
      data.validTo,
    );
    const existingOffer = existingByKey.get(key);

    // Optional flyer link with content-status warnings.
    let flyer: ExistingFlyer | null = null;
    if (data.flyerTitleEn) {
      const candidates =
        flyersByTitle.get(`${store.supermarketId}:${normalizeNameKey(data.flyerTitleEn)}`) ?? [];
      flyer =
        candidates.find(
          (item) =>
            sameTimestamp(item.validFrom, data.validFrom) &&
            sameTimestamp(item.validTo, data.validTo),
        ) ??
        candidates[0] ??
        null;
      if (!flyer) {
        issues.push({
          row: row.rowNumber,
          field: "flyer_title_en",
          code: "flyer_not_found",
          message: `No flyer titled "${data.flyerTitleEn}" exists for this supermarket. The offer will not be linked to a flyer.`,
          severity: "warning",
        });
      } else {
        if (flyer.status !== "published") {
          issues.push({
            row: row.rowNumber,
            field: "flyer_title_en",
            code: "flyer_not_published",
            message: "The linked flyer is not published. The offer is hidden publicly until the flyer is published.",
            severity: "warning",
          });
        }
        if (Date.parse(flyer.validTo) < now.getTime()) {
          issues.push({
            row: row.rowNumber,
            field: "flyer_title_en",
            code: "flyer_expired",
            message: "The linked flyer has expired. The offer is hidden publicly.",
            severity: "warning",
          });
        }
      }
    }

    const effectiveFlyerId = flyer?.id ?? existingOffer?.flyerId ?? null;
    const resolved: ResolvedRefs = {
      productId: product.id,
      supermarketId: store.supermarketId,
      branchId: store.branchId,
      flyerId: effectiveFlyerId,
      flyerPublishedAt: null,
    };
    const freshness = makeFreshness(
      source,
      data.sourceReference,
      data.sourceUrl,
      nowIso,
      data.verifiedAt,
      data.validTo,
    );

    // Step 5: duplicate row in the file for the same offer window.
    const firstRow = seen.get(key);
    if (firstRow !== undefined) {
      issues.push({
        row: row.rowNumber,
        code: "duplicate_in_file",
        message: `Duplicate offer window of row ${firstRow}. This row is skipped.`,
        severity: "warning",
      });
      records.push({
        rowNumber: row.rowNumber,
        action: "skipped",
        matchedBy: null,
        summary: "Duplicate offer row skipped.",
        issues,
        data,
        targetId: null,
        resolved,
        freshness,
        raw: row.values,
      });
      continue;
    }
    seen.set(key, row.rowNumber);

    const unchanged =
      existingOffer !== undefined &&
      money(existingOffer.offerPrice) === money(data.offerPrice) &&
      ((existingOffer.regularPrice === null && data.regularPrice === null) ||
        (existingOffer.regularPrice !== null &&
          data.regularPrice !== null &&
          money(existingOffer.regularPrice) === money(data.regularPrice))) &&
      existingOffer.isActive === data.isActive &&
      (existingOffer.flyerId ?? null) === effectiveFlyerId &&
      (existingOffer.titleEn ?? null) === (data.titleEn ?? null) &&
      (existingOffer.titleAr ?? null) === (data.titleAr ?? null) &&
      (existingOffer.sourceId ?? null) === (source.id ?? null) &&
      (existingOffer.sourceReference ?? null) === data.sourceReference &&
      sameTimestamp(existingOffer.verifiedAt ?? null, data.verifiedAt);

    const scopeLabel = `${store.storeName}${data.branchSlug ? ` / ${data.branchSlug}` : ""}`;
    let action: PreviewRecord["action"];
    let summary: string;
    if (!existingOffer) {
      action = "create";
      summary = `Create offer ${data.offerPrice.toFixed(2)} AED for "${product.nameEn}" at ${scopeLabel}`;
    } else if (unchanged) {
      action = "unchanged";
      summary = `Offer unchanged for "${product.nameEn}" at ${scopeLabel}`;
    } else {
      action = "update";
      summary = `Update offer to ${data.offerPrice.toFixed(2)} AED for "${product.nameEn}" at ${scopeLabel}`;
    }

    records.push({
      rowNumber: row.rowNumber,
      action,
      matchedBy: existingOffer ? "scope_key" : null,
      summary,
      issues,
      data,
      targetId: existingOffer?.id ?? null,
      resolved,
      freshness,
      raw: row.values,
    });
  }

  return records;
}

/* -------------------------------------------------------------------------- */
/* Flyers                                                                     */
/* -------------------------------------------------------------------------- */

function flyerKey(supermarketId: string, titleEn: string, validFrom: string, validTo: string): string {
  return `${supermarketId}:${normalizeNameKey(titleEn)}:${Date.parse(validFrom)}:${Date.parse(validTo)}`;
}

function processFlyers(
  payload: ImportPayload,
  existing: ExistingCatalog,
  source: { id: string | null; name: string | null },
  nowIso: string,
): PreviewRecord[] {
  const records: PreviewRecord[] = [];
  const lookup = createStoreLookup(existing);
  const existingByKey = new Map<string, ExistingFlyer>();
  for (const flyer of existing.flyers) {
    existingByKey.set(
      flyerKey(flyer.supermarketId, flyer.titleEn, flyer.validFrom, flyer.validTo),
      flyer,
    );
  }
  const seen = new Map<string, number>();

  for (const row of payload.rows) {
    const validation = validateFlyerRow(row.values, row.rowNumber, new Date(nowIso));
    const issues = [...validation.issues];
    if (!validation.data || issues.some((issue) => issue.severity === "error")) {
      records.push(failedRecord(row, issues, "Flyer row has validation errors."));
      continue;
    }
    const data = validation.data;
    const store = resolveStoreBranch(row, data.supermarketSlug, null, lookup, issues);
    if (!store) {
      records.push(failedRecord(row, issues, "Flyer row could not be matched.", {}));
      continue;
    }

    const key = flyerKey(store.supermarketId, data.titleEn, data.validFrom, data.validTo);
    const firstRow = seen.get(key);
    if (firstRow !== undefined) {
      issues.push({
        row: row.rowNumber,
        code: "duplicate_in_file",
        message: `Duplicate flyer of row ${firstRow}. This row is skipped.`,
        severity: "warning",
      });
      const freshness = makeFreshness(
        source,
        data.sourceReference,
        data.sourceUrl,
        nowIso,
        null,
        data.validTo,
      );
      records.push({
        rowNumber: row.rowNumber,
        action: "skipped",
        matchedBy: null,
        summary: "Duplicate flyer row skipped.",
        issues,
        data,
        targetId: null,
        resolved: { supermarketId: store.supermarketId },
        freshness,
        raw: row.values,
      });
      continue;
    }
    seen.set(key, row.rowNumber);

    const existingFlyer = existingByKey.get(key);
    const effectiveFlyerId = existingFlyer?.id ?? null;
    const merged: NormalizedFlyer = {
      ...data,
      descriptionEn: data.descriptionEn ?? existingFlyer?.descriptionEn ?? null,
      descriptionAr: data.descriptionAr ?? existingFlyer?.descriptionAr ?? null,
      coverImageUrl: data.coverImageUrl ?? existingFlyer?.coverImageUrl ?? null,
    };
    const freshness = makeFreshness(
      source,
      data.sourceReference,
      data.sourceUrl,
      nowIso,
      null,
      data.validTo,
    );

    const unchanged =
      existingFlyer !== undefined &&
      existingFlyer.titleEn === merged.titleEn &&
      existingFlyer.titleAr === merged.titleAr &&
      (existingFlyer.descriptionEn ?? null) === (merged.descriptionEn ?? null) &&
      (existingFlyer.descriptionAr ?? null) === (merged.descriptionAr ?? null) &&
      existingFlyer.status === merged.status &&
      (existingFlyer.coverImageUrl ?? null) === (merged.coverImageUrl ?? null) &&
      (existingFlyer.sourceId ?? null) === (source.id ?? null) &&
      (existingFlyer.sourceReference ?? null) === merged.sourceReference &&
      (existingFlyer.sourceUrl ?? null) === (merged.sourceUrl ?? null);

    let action: PreviewRecord["action"];
    let summary: string;
    if (!existingFlyer) {
      action = "create";
      summary = `Create flyer "${merged.titleEn}" for ${store.storeName} (${merged.status})`;
    } else if (unchanged) {
      action = "unchanged";
      summary = `Flyer unchanged: "${merged.titleEn}"`;
    } else {
      action = "update";
      summary = `Update flyer "${merged.titleEn}" for ${store.storeName} (${merged.status})`;
    }

    records.push({
      rowNumber: row.rowNumber,
      action,
      matchedBy: existingFlyer ? "flyer_key" : null,
      summary,
      issues,
      data: merged,
      targetId: effectiveFlyerId,
      resolved: {
        supermarketId: store.supermarketId,
        flyerId: effectiveFlyerId,
        flyerPublishedAt: existingFlyer?.publishedAt ?? null,
      },
      freshness,
      raw: row.values,
    });
  }

  return records;
}
