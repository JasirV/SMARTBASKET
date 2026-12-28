import type { ProductUnit } from "../../lib/product-units";

/** Largest accepted upload, in bytes. */
export const MAX_IMPORT_FILE_BYTES = 1_000_000;
/** Largest accepted number of data rows in one import. */
export const MAX_IMPORT_ROWS = 1000;

export const IMPORT_DATASETS = ["products", "prices", "offers", "flyers"] as const;
export type ImportDataset = (typeof IMPORT_DATASETS)[number];

export function isImportDataset(value: string): value is ImportDataset {
  return (IMPORT_DATASETS as readonly string[]).includes(value);
}

export type ImportAction = "create" | "update" | "unchanged" | "skipped" | "failed";
export type IssueSeverity = "error" | "warning";
export type RowStatus = "created" | "updated" | "unchanged" | "skipped" | "failed";

export interface ValidationIssue {
  /** Spreadsheet row number (header is row 1). 0 means the whole file. */
  row: number;
  field?: string;
  code: string;
  message: string;
  severity: IssueSeverity;
}

export interface RawRow {
  rowNumber: number;
  values: Record<string, string>;
}

export interface ImportPayload {
  dataset: ImportDataset;
  headers: string[];
  rows: RawRow[];
}

/* -------------------------------------------------------------------------- */
/* Normalized records                                                         */
/* -------------------------------------------------------------------------- */

export interface NormalizedProduct {
  barcode: string | null;
  slug: string | null;
  nameEn: string;
  nameAr: string;
  brand: string | null;
  categorySlug: string | null;
  unit: ProductUnit;
  quantity: number;
  descriptionEn: string | null;
  descriptionAr: string | null;
  imageUrl: string | null;
}

export interface ProductReference {
  barcode: string | null;
  slug: string | null;
  nameEn: string | null;
  brand: string | null;
  unit: ProductUnit | null;
  quantity: number | null;
}

export interface NormalizedPrice {
  supermarketSlug: string;
  branchSlug: string | null;
  productRef: ProductReference;
  price: number;
  currency: "AED";
  isInStock: boolean;
  notes: string | null;
  sourceReference: string;
  sourceUrl: string | null;
  verifiedAt: string | null;
}

export interface NormalizedOffer {
  supermarketSlug: string;
  branchSlug: string | null;
  productRef: ProductReference;
  flyerTitleEn: string | null;
  titleEn: string | null;
  titleAr: string | null;
  offerPrice: number;
  regularPrice: number | null;
  currency: "AED";
  validFrom: string;
  validTo: string;
  isActive: boolean;
  sourceReference: string;
  sourceUrl: string | null;
  verifiedAt: string | null;
}

export type FlyerStatus = "draft" | "published" | "archived";

export interface NormalizedFlyer {
  supermarketSlug: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  status: FlyerStatus;
  validFrom: string;
  validTo: string;
  coverImageUrl: string | null;
  sourceReference: string;
  sourceUrl: string | null;
}

export type NormalizedRecord =
  | NormalizedProduct
  | NormalizedPrice
  | NormalizedOffer
  | NormalizedFlyer;

/* -------------------------------------------------------------------------- */
/* Freshness and provenance                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Provenance for every imported price, offer, and flyer.
 * - sourceId / sourceName: the data source row
 * - sourceReference: the source's own id for this record (shelf tag, feed id)
 * - lastUpdatedAt: when this import wrote the record
 * - verifiedAt: when a person or trusted job last verified the price (may be null)
 * - validTo: offer or flyer expiration (null for shelf prices)
 */
export interface FreshnessInfo {
  sourceId: string | null;
  sourceName: string | null;
  sourceReference: string;
  sourceUrl: string | null;
  lastUpdatedAt: string;
  verifiedAt: string | null;
  validTo: string | null;
}

/* -------------------------------------------------------------------------- */
/* Existing catalog snapshot used for matching                                 */
/* -------------------------------------------------------------------------- */

export interface ExistingProduct {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  brand: string | null;
  barcode: string | null;
  unit: string;
  quantity: number;
  categoryId: string | null;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  imageUrl?: string | null;
}

export interface ExistingSupermarket {
  id: string;
  slug: string;
  nameEn?: string;
}

export interface ExistingBranch {
  id: string;
  supermarketId: string;
  slug: string;
}

export interface ExistingCategory {
  id: string;
  slug: string;
}

export interface ExistingFlyer {
  id: string;
  supermarketId: string;
  titleEn: string;
  titleAr: string;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  status: string;
  validFrom: string;
  validTo: string;
  coverImageUrl?: string | null;
  sourceId: string | null;
  sourceReference?: string | null;
  sourceUrl?: string | null;
  publishedAt?: string | null;
}

export interface ExistingPrice {
  id: string;
  productId: string;
  supermarketId: string;
  branchId: string | null;
  price: number;
  isInStock: boolean;
  sourceId: string | null;
  sourceReference?: string | null;
  verifiedAt: string | null;
  notes?: string | null;
}

export interface ExistingOffer {
  id: string;
  productId: string;
  supermarketId: string;
  branchId: string | null;
  offerPrice: number;
  regularPrice: number | null;
  validFrom: string;
  validTo: string;
  isActive: boolean;
  flyerId: string | null;
  titleEn?: string | null;
  titleAr?: string | null;
  sourceId: string | null;
  sourceReference?: string | null;
  verifiedAt?: string | null;
}

export interface ExistingCatalog {
  products: ExistingProduct[];
  supermarkets: ExistingSupermarket[];
  branches: ExistingBranch[];
  categories: ExistingCategory[];
  flyers: ExistingFlyer[];
  prices: ExistingPrice[];
  offers: ExistingOffer[];
}

/* -------------------------------------------------------------------------- */
/* Preview                                                                    */
/* -------------------------------------------------------------------------- */

export interface ResolvedRefs {
  productId?: string | null;
  supermarketId?: string | null;
  branchId?: string | null;
  categoryId?: string | null;
  flyerId?: string | null;
  /** Publish timestamp of an existing flyer, to keep it on updates. */
  flyerPublishedAt?: string | null;
}

export interface PreviewRecord {
  rowNumber: number;
  action: ImportAction;
  matchedBy: string | null;
  summary: string;
  issues: ValidationIssue[];
  data: NormalizedRecord | null;
  targetId: string | null;
  resolved: ResolvedRefs;
  freshness: FreshnessInfo | null;
  raw: Record<string, string>;
}

export interface ImportSummary {
  total: number;
  create: number;
  update: number;
  unchanged: number;
  skipped: number;
  failed: number;
  warnings: number;
}

export interface ImportPreview {
  dataset: ImportDataset;
  headers: string[];
  generatedAt: string;
  source: { id: string | null; name: string | null };
  fatalErrors: ValidationIssue[];
  summary: ImportSummary;
  records: PreviewRecord[];
  searchIndex: { provider: "postgres"; action: "automatic"; note: string };
}

/* -------------------------------------------------------------------------- */
/* Execution                                                                  */
/* -------------------------------------------------------------------------- */

export interface ImportRowResult {
  rowNumber: number;
  status: RowStatus;
  action: ImportAction;
  issues: ValidationIssue[];
  rowData: Record<string, string> | null;
  targetId: string | null;
}

export interface ImportResultSummary {
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
  warnings: number;
}

export interface ImportExecutionResult {
  jobId: string;
  status: "succeeded" | "failed";
  summary: ImportResultSummary;
  rows: ImportRowResult[];
  errorMessage: string | null;
}

export interface ImportRecordContext {
  dataset: ImportDataset;
  actorUserId: string | null;
  now: string;
  sourceId: string | null;
  sourceReference: string;
  sourceUrl: string | null;
}

export interface ImportWriter {
  apply(record: PreviewRecord, context: ImportRecordContext): Promise<{ id: string }>;
}

export interface JobCreateInput {
  sourceId: string;
  dataset: ImportDataset;
  actorUserId: string | null;
  total: number;
  fileName: string | null;
  fileFormat: string | null;
  payload: ImportPayload;
  retryOf: string | null;
  metadata: Record<string, unknown>;
  now: string;
}

export interface JobFinishInput {
  status: "succeeded" | "failed";
  finishedAt: string;
  processed: number;
  failed: number;
  created: number;
  updated: number;
  skipped: number;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
}

export interface ImportJobStore {
  createJob(input: JobCreateInput): Promise<{ id: string }>;
  finishJob(jobId: string, input: JobFinishInput): Promise<void>;
  recordRows(jobId: string, rows: ImportRowResult[]): Promise<void>;
}
