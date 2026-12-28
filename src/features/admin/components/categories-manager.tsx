"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Category } from "@/types/database";

const emptyForm = { parentId: "", slug: "", nameEn: "", nameAr: "", icon: "", displayOrder: "0", isActive: true };

export function CategoriesManager({ items }: { items: Category[] }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function startEdit(item: Category) {
    setEditing(item);
    setForm({
      parentId: item.parent_id ?? "",
      slug: item.slug,
      nameEn: item.name_en,
      nameAr: item.name_ar,
      icon: item.icon ?? "",
      displayOrder: String(item.display_order),
      isActive: item.is_active,
    });
  }
  function reset() { setEditing(null); setForm(emptyForm); setMessage(null); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      parentId: form.parentId || null,
      slug: form.slug,
      nameEn: form.nameEn,
      nameAr: form.nameAr,
      icon: form.icon || null,
      displayOrder: Number(form.displayOrder) || 0,
      isActive: form.isActive,
    };
    const url = editing ? `/api/admin/categories/${editing.id}` : "/api/admin/categories";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    reset();
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this category?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  const byId = new Map(items.map((i) => [i.id, i]));

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editing ? "Edit category" : "New category"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Parent</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                <option value="">None</option>
                {items.map((c) => <option key={c.id} value={c.id}>{locale === "ar" ? c.name_ar : c.name_en}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Slug</Label><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (EN)</Label><Input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (AR)</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Icon</Label><Input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Display order</Label><Input type="number" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} /></div>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editing ? "Save" : "Create"}</Button>
              {editing ? <Button type="button" variant="outline" onClick={reset}>Cancel</Button> : null}
            </div>
          </form>
          {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "mt-3 text-sm text-destructive" : "mt-3 text-sm text-success"}>{message.text}</p> : null}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-start font-medium">Name</th>
                <th className="px-4 py-3 text-start font-medium">Slug</th>
                <th className="px-4 py-3 text-start font-medium">Parent</th>
                <th className="px-4 py-3 text-start font-medium">Active</th>
                <th className="px-4 py-3 text-start font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">{locale === "ar" ? item.name_ar : item.name_en}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.slug}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.parent_id ? (byId.get(item.parent_id) ? (locale === "ar" ? byId.get(item.parent_id)!.name_ar : byId.get(item.parent_id)!.name_en) : item.parent_id) : "—"}</td>
                  <td className="px-4 py-3">{item.is_active ? "Yes" : "No"}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => startEdit(item)}>Edit</Button>
                      <Button size="sm" variant="destructive" onClick={() => remove(item.id)} disabled={busy}>Delete</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}