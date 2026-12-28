"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Product } from "@/types/database";

type Cat = { id: string; name_en: string; name_ar: string };

const UNITS = ["piece","g","kg","ml","l","pack","box","bag","bottle","can","jar","tub","carton","roll"];

const emptyForm = {
  categoryId: "",
  slug: "",
  nameEn: "",
  nameAr: "",
  brand: "",
  barcode: "",
  unit: "piece",
  quantity: "1",
  descriptionEn: "",
  descriptionAr: "",
  imageUrl: "",
  isActive: true,
};

export function ProductsManager({ items, categories }: { items: Product[]; categories: Cat[] }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function catName(c: Cat) { return locale === "ar" ? c.name_ar : c.name_en; }
  const catById = new Map(categories.map((c) => [c.id, c]));

  function startEdit(item: Product) {
    setEditing(item);
    setForm({
      categoryId: item.category_id ?? "",
      slug: item.slug,
      nameEn: item.name_en,
      nameAr: item.name_ar,
      brand: item.brand ?? "",
      barcode: item.barcode ?? "",
      unit: item.unit,
      quantity: String(item.quantity),
      descriptionEn: item.description_en ?? "",
      descriptionAr: item.description_ar ?? "",
      imageUrl: item.image_url ?? "",
      isActive: item.is_active,
    });
  }
  function reset() { setEditing(null); setForm(emptyForm); setMessage(null); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      categoryId: form.categoryId || null,
      slug: form.slug,
      nameEn: form.nameEn,
      nameAr: form.nameAr,
      brand: form.brand || null,
      barcode: form.barcode || null,
      unit: form.unit,
      quantity: Number(form.quantity) || 1,
      descriptionEn: form.descriptionEn || null,
      descriptionAr: form.descriptionAr || null,
      imageUrl: form.imageUrl || null,
      isActive: form.isActive,
    };
    const url = editing ? `/api/admin/products/${editing.id}` : "/api/admin/products";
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
    if (!confirm("Delete this product?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editing ? "Edit product" : "New product"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Category</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{catName(c)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Slug</Label><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (EN)</Label><Input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (AR)</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Brand</Label><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Barcode</Label><Input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Unit</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Quantity</Label><Input value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Image URL</Label><Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} /></div>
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
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-start font-medium">Name</th>
                <th className="px-4 py-3 text-start font-medium">Category</th>
                <th className="px-4 py-3 text-start font-medium">Unit</th>
                <th className="px-4 py-3 text-start font-medium">Active</th>
                <th className="px-4 py-3 text-start font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">{locale === "ar" ? item.name_ar : item.name_en}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.category_id ? (catById.get(item.category_id) ? (locale === "ar" ? catById.get(item.category_id)!.name_ar : catById.get(item.category_id)!.name_en) : item.category_id) : "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.unit}</td>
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