"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { DataSource, DataImportJob } from "@/types/database";
import type { ImportDataset, ImportPreview, ImportResultSummary, ImportRowResult } from "@/features/ingestion/types";

const SOURCE_TYPES = [
  "manual",
  "flyer_upload",
  "csv_import",
  "excel_import",
  "api",
  "feed",
  "partner",
  "d4d",
  "seed",
] as const;

const CONNECTOR_KEYS = ["", "authorized_api", "official_feed", "data_partnership", "d4d"] as const;

const DATASETS: ImportDataset[] = ["products", "prices", "offers", "flyers"];

const emptySource = { slug: "", name: "", description: "", sourceType: "manual", baseUrl: "", connectorKey: "", isActive: true };

interface ExecutionResult {
  jobId: string;
  status: string;
  summary: ImportResultSummary;
  rows: ImportRowResult[];
}

export function ImportsManager({ sources, jobs }: { sources: DataSource[]; jobs: DataImportJob[] }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const tImp = useTranslations("Admin.imports");
  const router = useRouter();
  const [sourceForm, setSourceForm] = useState(emptySource);
  const [editingSource, setEditingSource] = useState<DataSource | null>(null);
  const [jobSourceId, setJobSourceId] = useState(sources[0]?.id ?? "");
  const [jobType, setJobType] = useState<DataImportJob["job_type"]>("other");
  const [dataset, setDataset] = useState<ImportDataset>("prices");
  const [file, setFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function startEdit(s: DataSource) {
    setEditingSource(s);
    setSourceForm({
      slug: s.slug,
      name: s.name,
      description: s.description ?? "",
      sourceType: s.source_type as (typeof SOURCE_TYPES)[number],
      baseUrl: s.base_url ?? "",
      connectorKey: s.connector_key ?? "",
      isActive: s.is_active,
    });
  }
  function resetSource() { setEditingSource(null); setSourceForm(emptySource); setMessage(null); }

  async function submitSource(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      slug: sourceForm.slug,
      name: sourceForm.name,
      description: sourceForm.description || null,
      sourceType: sourceForm.sourceType,
      baseUrl: sourceForm.baseUrl || null,
      connectorKey: sourceForm.connectorKey || null,
      isActive: sourceForm.isActive,
    };
    const url = editingSource ? `/api/admin/data-sources/${editingSource.id}` : "/api/admin/data-sources";
    const method = editingSource ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    resetSource();
    router.refresh();
  }

  async function removeSource(id: string) {
    if (!confirm("Delete this data source?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/data-sources/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  async function createJob(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const res = await fetch("/api/admin/import-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceId: jobSourceId, jobType }),
    });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    router.refresh();
  }

  function buildImportForm(): FormData | null {
    if (!jobSourceId) return null;
    const form = new FormData();
    form.set("dataset", dataset);
    form.set("sourceId", jobSourceId);
    if (file) {
      form.set("file", file);
    } else {
      form.set("text", csvText);
      form.set("fileName", "manual-entry.csv");
    }
    return form;
  }

  async function runPreview() {
    const form = buildImportForm();
    if (!form) return;
    setBusy(true); setMessage(null); setPreview(null); setResult(null);
    const res = await fetch("/api/admin/imports/preview", { method: "POST", body: form });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) {
      setMessage({ kind: "error", text: data?.message ?? tImp("loadError") });
      return;
    }
    setPreview(data.preview as ImportPreview);
  }

  async function runExecute() {
    const form = buildImportForm();
    if (!form) return;
    setBusy(true); setMessage(null);
    const res = await fetch("/api/admin/imports/execute", { method: "POST", body: form });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) {
      setMessage({ kind: "error", text: data?.message ?? tErr("generic") });
      return;
    }
    setResult({
      jobId: data.jobId,
      status: data.status,
      summary: data.summary,
      rows: data.rows,
    });
    setPreview(null);
    setMessage({ kind: "ok", text: t("users.saved") });
    router.refresh();
  }

  async function retryJob(jobId: string) {
    if (!confirm("Retry this import job with its saved rows?")) return;
    setBusy(true); setMessage(null);
    const res = await fetch("/api/admin/imports/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId }),
    });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) {
      setMessage({ kind: "error", text: data?.message ?? tErr("generic") });
      return;
    }
    setResult({ jobId: data.jobId, status: data.status, summary: data.summary, rows: data.rows });
    setMessage({ kind: "ok", text: t("users.saved") });
    router.refresh();
  }

  const sourceName = (id: string) => sources.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editingSource ? "Edit data source" : "New data source"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submitSource} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Slug</Label><Input value={sourceForm.slug} onChange={(e) => setSourceForm({ ...sourceForm, slug: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name</Label><Input value={sourceForm.name} onChange={(e) => setSourceForm({ ...sourceForm, name: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Description</Label><Input value={sourceForm.description} onChange={(e) => setSourceForm({ ...sourceForm, description: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Type</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={sourceForm.sourceType} onChange={(e) => setSourceForm({ ...sourceForm, sourceType: e.target.value as (typeof SOURCE_TYPES)[number] })}>
                {SOURCE_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Base URL</Label><Input value={sourceForm.baseUrl} onChange={(e) => setSourceForm({ ...sourceForm, baseUrl: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Connector (prepared, inactive without credentials)</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={sourceForm.connectorKey} onChange={(e) => setSourceForm({ ...sourceForm, connectorKey: e.target.value })}>
                {CONNECTOR_KEYS.map((s) => <option key={s} value={s}>{s || "none"}</option>)}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={sourceForm.isActive} onChange={(e) => setSourceForm({ ...sourceForm, isActive: e.target.checked })} /> Active</label>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editingSource ? "Save" : "Create"}</Button>
              {editingSource ? <Button type="button" variant="outline" onClick={resetSource}>Cancel</Button> : null}
            </div>
          </form>
          {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "mt-3 text-sm text-destructive" : "mt-3 text-sm text-success"}>{message.text}</p> : null}
        </CardContent>
      </Card>

      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">Import authorized data (CSV or Excel)</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="max-w-3xl text-sm text-muted-foreground">
            Use only data you have permission to import. Every price, offer, and flyer needs a source reference.
            {" "}Sample files:{" "}
            {DATASETS.map((name) => (
              <a key={name} className="me-2 underline" href={`/samples/imports/${name}.csv`} download>{name}.csv</a>
            ))}
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label>Data type</Label>
              <select aria-label="Import data type" className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={dataset} onChange={(e) => { setDataset(e.target.value as ImportDataset); setPreview(null); setResult(null); }}>
                {DATASETS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Data source</Label>
              <select aria-label="Import data source" className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={jobSourceId} onChange={(e) => setJobSourceId(e.target.value)}>
                {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>File (.csv or .xlsx)</Label>
              <Input type="file" accept=".csv,.xlsx,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Or paste CSV rows</Label>
            <textarea aria-label="CSV text" rows={4} className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs" placeholder="supermarket_slug,price,source_reference,..." value={csvText} onChange={(e) => setCsvText(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={runPreview} disabled={busy || !jobSourceId || (!file && !csvText.trim())}>Preview</Button>
            <Button type="button" onClick={runExecute} disabled={busy || !preview || !jobSourceId || (!file && !csvText.trim())}>Import rows</Button>
          </div>
          {preview ? (
            <div className="flex flex-col gap-3" data-testid="import-preview">
              <p className="text-sm text-muted-foreground">
                {tImp("records")}: {preview.summary.total} · create {preview.summary.create} · update {preview.summary.update} · unchanged {preview.summary.unchanged} · skipped {preview.summary.skipped} · failed {preview.summary.failed} · warnings {preview.summary.warnings}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-start font-medium">Row</th>
                      <th className="px-3 py-2 text-start font-medium">Action</th>
                      <th className="px-3 py-2 text-start font-medium">Summary</th>
                      <th className="px-3 py-2 text-start font-medium">Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.records.slice(0, 100).map((record) => (
                      <tr key={record.rowNumber} className="border-b border-border last:border-0">
                        <td className="px-3 py-2 tabular-nums">{record.rowNumber}</td>
                        <td className="px-3 py-2">{record.action}</td>
                        <td className="px-3 py-2">{record.summary}</td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {record.issues.map((issue, index) => <div key={index}>{issue.severity}: {issue.message}</div>)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
          {result ? (
            <div className="flex flex-col gap-2" data-testid="import-result">
              <p className="text-sm">
                Job {result.jobId}: {result.status} · created {result.summary.created} · updated {result.summary.updated} · unchanged {result.summary.unchanged} · skipped {result.summary.skipped} · failed {result.summary.failed}
              </p>
              {result.rows.filter((row) => row.status === "failed").map((row) => (
                <p key={row.rowNumber} className="text-sm text-destructive">Row {row.rowNumber}: {row.issues.map((i) => i.message).join(" ") || "failed"}</p>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b border-border px-4 py-4"><CardTitle className="text-base">Data sources</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">Name</th>
                  <th className="px-4 py-3 text-start font-medium">Type</th>
                  <th className="px-4 py-3 text-start font-medium">Connector</th>
                  <th className="px-4 py-3 text-start font-medium">Active</th>
                  <th className="px-4 py-3 text-start font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{s.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.source_type}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.connector_key ?? "none"}</td>
                    <td className="px-4 py-3">{s.is_active ? "Yes" : "No"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => startEdit(s)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => removeSource(s.id)} disabled={busy}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {sources.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">Create import job</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={createJob} className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Source</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={jobSourceId} onChange={(e) => setJobSourceId(e.target.value)}>
                {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={jobType} onChange={(e) => setJobType(e.target.value as DataImportJob["job_type"])}>
                {["flyers","prices","products","offers","supermarkets","other"].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <Button type="submit" disabled={busy || sources.length === 0}>Create job</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b border-border px-4 py-4"><CardTitle className="text-base">Recent import jobs</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">Source</th>
                  <th className="px-4 py-3 text-start font-medium">Type</th>
                  <th className="px-4 py-3 text-start font-medium">Status</th>
                  <th className="px-4 py-3 text-start font-medium">Records</th>
                  <th className="px-4 py-3 text-start font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{sourceName(job.source_id)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{job.job_type}</td>
                    <td className="px-4 py-3">{job.status}</td>
                    <td className="px-4 py-3 tabular-nums">{job.records_processed} / {job.records_failed} / {job.records_total}</td>
                    <td className="px-4 py-3">
                      {job.status === "failed" && job.source_payload ? (
                        <Button size="sm" variant="outline" onClick={() => retryJob(job.id)} disabled={busy}>Retry</Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {jobs.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
