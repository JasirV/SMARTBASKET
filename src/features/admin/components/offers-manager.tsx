"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Offer } from "@/types/database";

type Product = { id: string; name_en: string; name_ar: string };
type Market = { id: string; name_en: string; name_ar: string };
type Branch = { id: string; name_en: string; name_ar: string; supermarket_id: string };
type Flyer = { id: string; title_en: string; title_ar: string };

const toLocal = (iso: string) => iso ? iso.slice(0, 16) : "";

const emptyForm = {
  productId: "",
  supermarketId: "",
  branchId: "",
  flyerId: "",
  titleEn: "",
  titleAr: "",
  offerPrice: "",
  regularPrice: "",
  validFrom: "",
  validTo: "",
  isActive: true,
};

export function OffersManager({ items, products, supermarkets, branches, flyers }: {
  items: Offer[];
  products: Product[];
  supermarkets: Market[];
  branches: Branch[];
  flyers: Flyer[];
}) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState<Offer | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function nameOf(list: { id: string; name_en?: string; name_ar?: string; title_en?: string; title_ar?: string }[], id: string) {
    const x = list.find((i) => i.id === id);
    if (!x) return id;
    const en = x.name_en ?? x.title_en ?? "";
    const ar = x.name_ar ?? x.title_ar ?? "";
    return locale === "ar" ? ar : en;
  }

  function startEdit(item: Offer) {
    setEditing(item);
    setForm({
      productId: item.product_id,
      supermarketId: item.supermarket_id,
      branchId: item.branch_id ?? "",
      flyerId: item.flyer_id ?? "",
      titleEn: item.title_en ?? "",
      titleAr: item.title_ar ?? "",
      offerPrice: String(item.offer_price),
      regularPrice: item.regular_price != null ? String(item.regular_price) : "",
      validFrom: toLocal(item.valid_from),
      validTo: toLocal(item.valid_to),
      isActive: item.is_active,
    });
  }
  function reset() { setEditing(null); setForm(emptyForm); setMessage(null); }

  const filteredBranches = branches.filter((b) => b.supermarket_id === form.supermarketId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      productId: form.productId,
      supermarketId: form.supermarketId,
      branchId: form.branchId || null,
      flyerId: form.flyerId || null,
      titleEn: form.titleEn || null,
      titleAr: form.titleAr || null,
      offerPrice: Number(form.offerPrice),
      regularPrice: form.regularPrice ? Number(form.regularPrice) : null,
      validFrom: new Date(form.validFrom).toISOString(),
      validTo: new Date(form.validTo).toISOString(),
      isActive: form.isActive,
    };
    const url = editing ? `/api/admin/offers/${editing.id}` : "/api/admin/offers";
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
    if (!confirm("Delete this offer?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/offers/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editing ? "Edit offer" : "New offer"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Product</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} required>
                <option value="">Select</option>
                {products.map((p) => <option key={p.id} value={p.id}>{nameOf(products, p.id)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Supermarket</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.supermarketId} onChange={(e) => setForm({ ...form, supermarketId: e.target.value, branchId: "" })} required>
                <option value="">Select</option>
                {supermarkets.map((m) => <option key={m.id} value={m.id}>{nameOf(supermarkets, m.id)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Branch (optional)</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                <option value="">Chain-wide</option>
                {filteredBranches.map((b) => <option key={b.id} value={b.id}>{nameOf(branches, b.id)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Flyer (optional)</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.flyerId} onChange={(e) => setForm({ ...form, flyerId: e.target.value })}>
                <option value="">None</option>
                {flyers.map((f) => <option key={f.id} value={f.id}>{nameOf(flyers, f.id)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Title (EN)</Label><Input value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Title (AR)</Label><Input value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Offer price</Label><Input type="number" step="0.01" value={form.offerPrice} onChange={(e) => setForm({ ...form, offerPrice: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Regular price</Label><Input type="number" step="0.01" value={form.regularPrice} onChange={(e) => setForm({ ...form, regularPrice: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Valid from</Label><Input type="datetime-local" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Valid to</Label><Input type="datetime-local" value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} required /></div>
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
                <th className="px-4 py-3 text-start font-medium">Product</th>
                <th className="px-4 py-3 text-start font-medium">Supermarket</th>
                <th className="px-4 py-3 text-start font-medium">Price</th>
                <th className="px-4 py-3 text-start font-medium">Valid to</th>
                <th className="px-4 py-3 text-start font-medium">Active</th>
                <th className="px-4 py-3 text-start font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">{nameOf(products, item.product_id)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{nameOf(supermarkets, item.supermarket_id)}</td>
                  <td className="px-4 py-3 tabular-nums">{item.offer_price}</td>
                  <td className="px-4 py-3 text-muted-foreground">{new Date(item.valid_to).toLocaleDateString()}</td>
                  <td className="px-4 py-3">{item.is_active ? "Yes" : "No"}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => startEdit(item)}>Edit</Button>
                      <Button size="sm" variant="destructive" onClick={() => remove(item.id)} disabled={busy}>Delete</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}