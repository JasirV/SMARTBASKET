/**
 * Local sample import run (no Supabase needed).
 *
 * Sends the sample CSV files in public/samples/imports/ through the same
 * pipeline and executor that the admin API uses, with the in-memory writer
 * and job store. Runs the set twice: the second pass must be unchanged.
 *
 * Usage: npm run import:sample
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv, tabularToPayload } from "../src/features/ingestion/lib/csv";
import { runImportPipeline } from "../src/features/ingestion/lib/pipeline";
import { executeImport, hasImportableRows } from "../src/features/ingestion/lib/executor";
import { createMemoryIngestion } from "../src/features/ingestion/lib/memory";
import { createSampleExistingCatalog } from "../src/features/ingestion/data/sample-existing";
import type { ImportDataset, ImportPayload } from "../src/features/ingestion/types";

const ORDER: ImportDataset[] = ["flyers", "products", "prices", "offers"];
const SOURCE = { id: "demo-seed", name: "Demo Seed (fictional sample data)" };

function loadPayload(dataset: ImportDataset): ImportPayload {
  const file = join(process.cwd(), "public", "samples", "imports", `${dataset}.csv`);
  const text = readFileSync(file, "utf8");
  return tabularToPayload(parseCsv(text), dataset);
}

async function main() {
  const memory = createMemoryIngestion(createSampleExistingCatalog());
  let failures = 0;

  for (const pass of [1, 2]) {
    console.log(`\nPass ${pass}`);
    for (const dataset of ORDER) {
      const payload = loadPayload(dataset);
      const preview = runImportPipeline({
        payload,
        existing: memory.catalog(),
        source: SOURCE,
        now: new Date(),
      });
      if (preview.fatalErrors.some((issue) => issue.severity === "error")) {
        console.error(`  ${dataset}: fatal errors`);
        for (const issue of preview.fatalErrors) console.error(`    - ${issue.message}`);
        failures += 1;
        continue;
      }
      const s = preview.summary;
      console.log(
        `  ${dataset}: total=${s.total} create=${s.create} update=${s.update} unchanged=${s.unchanged} skipped=${s.skipped} failed=${s.failed} warnings=${s.warnings}`,
      );
      for (const record of preview.records) {
        if (record.action === "failed") {
          failures += 1;
          console.error(`    row ${record.rowNumber} failed: ${record.issues.map((i) => i.message).join(" ")}`);
        }
      }

      if (pass === 1) {
        if (!hasImportableRows(preview)) {
          console.log(`    no rows to import on pass 1`);
          continue;
        }
        const result = await executeImport({
          preview,
          payload,
          writer: memory.writer,
          jobStore: memory.jobStore,
          actorUserId: null,
          sourceId: SOURCE.id,
          sourceName: SOURCE.name,
          fileName: `${dataset}.csv`,
          fileFormat: "csv",
          now: new Date(),
        });
        console.log(
          `    job ${result.jobId}: ${result.status} created=${result.summary.created} updated=${result.summary.updated} unchanged=${result.summary.unchanged} skipped=${result.summary.skipped} failed=${result.summary.failed}`,
        );
        if (result.status !== "succeeded" || result.summary.failed > 0) failures += 1;
      } else if (hasImportableRows(preview)) {
        failures += 1;
        console.error(`    expected all rows to be unchanged on pass 2`);
      }
    }
  }

  if (failures > 0) {
    console.error(`\nSample import finished with ${failures} problem(s).`);
    process.exit(1);
  }
  console.log(`\nSample import OK. Catalog now has ${memory.catalog().flyers.length} flyers, ${memory.catalog().products.length} products, ${memory.catalog().prices.length} prices, ${memory.catalog().offers.length} offers.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
