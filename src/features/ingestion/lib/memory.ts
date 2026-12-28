import type {
  ExistingCatalog,
  ExistingFlyer,
  ExistingOffer,
  ExistingPrice,
  ExistingProduct,
  ImportJobStore,
  ImportRecordContext,
  ImportRowResult,
  ImportWriter,
  NormalizedFlyer,
  NormalizedOffer,
  NormalizedPrice,
  NormalizedProduct,
  PreviewRecord,
} from "../types";
import type { JobCreateInput, JobFinishInput } from "../types";
import { slugify } from "./normalize";

/**
 * In-memory import writer and job store.
 *
 * Used by unit tests and the local sample import command so the full
 * pipeline (preview -> save -> results -> re-import) runs without Supabase.
 * This is a local demo store only. It is never used by API routes.
 */

export interface MemoryJobRecord {
  id: string;
  sourceId: string;
  dataset: string;
  actorUserId: string | null;
  fileName: string | null;
  fileFormat: string | null;
  payload: JobCreateInput["payload"];
  retryOf: string | null;
  status: "running" | "succeeded" | "failed";
  startedAt: string;
  finishedAt: string | null;
  recordsTotal: number;
  recordsProcessed: number;
  recordsFailed: number;
  recordsCreated: number;
  recordsUpdated: number;
  recordsSkipped: number;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
}

export interface MemoryIngestion {
  writer: ImportWriter;
  jobStore: ImportJobStore;
  catalog(): ExistingCatalog;
  jobs: MemoryJobRecord[];
  jobRows: Map<string, ImportRowResult[]>;
  state: ExistingCatalog;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createMemoryIngestion(initial: ExistingCatalog): MemoryIngestion {
  const state: ExistingCatalog = clone(initial);
  let idCounter = 0;
  let jobCounter = 0;
  const nextId = (prefix: string) => `mem-${prefix}-${(idCounter += 1)}`;

  const jobs: MemoryJobRecord[] = [];
  const jobRows = new Map<string, ImportRowResult[]>();

  const writer: ImportWriter = {
    async apply(record: PreviewRecord, context: ImportRecordContext) {
      switch (context.dataset) {
        case "products": {
          const data = record.data as NormalizedProduct;
          const row: ExistingProduct = {
            id: record.targetId ?? nextId("product"),
            slug: data.slug ?? (slugify(data.nameEn) || "product"),
            nameEn: data.nameEn,
            nameAr: data.nameAr,
            brand: data.brand,
            barcode: data.barcode,
            unit: data.unit,
            quantity: data.quantity,
            categoryId: record.resolved.categoryId ?? null,
            descriptionEn: data.descriptionEn,
            descriptionAr: data.descriptionAr,
            imageUrl: data.imageUrl,
          };
          if (record.action === "create") {
            state.products.push(row);
          } else {
            const index = state.products.findIndex((item) => item.id === record.targetId);
            if (index < 0) throw new Error("Product not found.");
            state.products[index] = row;
          }
          return { id: row.id };
        }
        case "prices": {
          const data = record.data as NormalizedPrice;
          if (!record.resolved.productId || !record.resolved.supermarketId) {
            throw new Error("Missing product or supermarket reference.");
          }
          const row: ExistingPrice = {
            id: record.targetId ?? nextId("price"),
            productId: record.resolved.productId,
            supermarketId: record.resolved.supermarketId,
            branchId: record.resolved.branchId ?? null,
            price: data.price,
            isInStock: data.isInStock,
            sourceId: context.sourceId,
            sourceReference: data.sourceReference,
            verifiedAt: data.verifiedAt,
            notes: data.notes,
          };
          if (record.action === "create") {
            state.prices.push(row);
          } else {
            const index = state.prices.findIndex((item) => item.id === record.targetId);
            if (index < 0) throw new Error("Price not found.");
            state.prices[index] = row;
          }
          return { id: row.id };
        }
        case "offers": {
          const data = record.data as NormalizedOffer;
          if (!record.resolved.productId || !record.resolved.supermarketId) {
            throw new Error("Missing product or supermarket reference.");
          }
          const row: ExistingOffer = {
            id: record.targetId ?? nextId("offer"),
            productId: record.resolved.productId,
            supermarketId: record.resolved.supermarketId,
            branchId: record.resolved.branchId ?? null,
            offerPrice: data.offerPrice,
            regularPrice: data.regularPrice,
            validFrom: data.validFrom,
            validTo: data.validTo,
            isActive: data.isActive,
            flyerId: record.resolved.flyerId ?? null,
            titleEn: data.titleEn,
            titleAr: data.titleAr,
            sourceId: context.sourceId,
            sourceReference: data.sourceReference,
            verifiedAt: data.verifiedAt,
          };
          if (record.action === "create") {
            state.offers.push(row);
          } else {
            const index = state.offers.findIndex((item) => item.id === record.targetId);
            if (index < 0) throw new Error("Offer not found.");
            state.offers[index] = row;
          }
          return { id: row.id };
        }
        case "flyers": {
          const data = record.data as NormalizedFlyer;
          if (!record.resolved.supermarketId) {
            throw new Error("Missing supermarket reference.");
          }
          const existing = state.flyers.find((item) => item.id === record.targetId);
          const publishedAt =
            data.status === "published"
              ? (existing?.publishedAt ?? context.now)
              : (existing?.publishedAt ?? null);
          const row: ExistingFlyer = {
            id: record.targetId ?? nextId("flyer"),
            supermarketId: record.resolved.supermarketId,
            titleEn: data.titleEn,
            titleAr: data.titleAr,
            descriptionEn: data.descriptionEn,
            descriptionAr: data.descriptionAr,
            status: data.status,
            validFrom: data.validFrom,
            validTo: data.validTo,
            coverImageUrl: data.coverImageUrl,
            sourceId: context.sourceId,
            sourceReference: data.sourceReference,
            sourceUrl: data.sourceUrl,
            publishedAt,
          };
          if (record.action === "create") {
            state.flyers.push(row);
          } else {
            const index = state.flyers.findIndex((item) => item.id === record.targetId);
            if (index < 0) throw new Error("Flyer not found.");
            state.flyers[index] = row;
          }
          return { id: row.id };
        }
      }
    },
  };

  const jobStore: ImportJobStore = {
    async createJob(input: JobCreateInput) {
      const id = `mem-job-${(jobCounter += 1)}`;
      jobs.push({
        id,
        sourceId: input.sourceId,
        dataset: input.dataset,
        actorUserId: input.actorUserId,
        fileName: input.fileName,
        fileFormat: input.fileFormat,
        payload: input.payload,
        retryOf: input.retryOf,
        status: "running",
        startedAt: input.now,
        finishedAt: null,
        recordsTotal: input.total,
        recordsProcessed: 0,
        recordsFailed: 0,
        recordsCreated: 0,
        recordsUpdated: 0,
        recordsSkipped: 0,
        errorMessage: null,
        metadata: input.metadata,
      });
      jobRows.set(id, []);
      return { id };
    },
    async finishJob(jobId: string, input: JobFinishInput) {
      const job = jobs.find((item) => item.id === jobId);
      if (!job) throw new Error("Import job not found.");
      job.status = input.status;
      job.finishedAt = input.finishedAt;
      job.recordsProcessed = input.processed;
      job.recordsFailed = input.failed;
      job.recordsCreated = input.created;
      job.recordsUpdated = input.updated;
      job.recordsSkipped = input.skipped;
      job.errorMessage = input.errorMessage;
      job.metadata = input.metadata;
    },
    async recordRows(jobId: string, rows: ImportRowResult[]) {
      jobRows.set(jobId, rows);
    },
  };

  return {
    writer,
    jobStore,
    jobs,
    jobRows,
    state,
    catalog() {
      return clone(state);
    },
  };
}
