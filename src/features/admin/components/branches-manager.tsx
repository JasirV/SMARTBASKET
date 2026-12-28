"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Branch } from "@/types/database";

type Market = { id: string; name_en: string; name_ar: string };

const EMIRATES = ["Abu Dhabi","Dubai","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"];

const emptyForm = {
  supermarketId: "",
  slug: "",
  nameEn: "",
  nameAr: "",
  emirate: "Dubai",
  area: "",
  addressLine: "",
  latitude: "25.2048",
  longitude: "55.2708",
  phone: "",
  isActive: true,
};

export function BranchesManager({ items, supermarkets }: { items: Branch[]; supermarkets: Market[] }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();

  const [editing, setEditing] = useState<Branch | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function marketName(m: Market) { return locale === "ar" ? m.name_ar : m.name_en; }
  const marketById = new Map(supermarkets.map((m) => [m.id, m]));

  function startEdit(item: Branch) {
    setEditing(item);
    setForm({
      supermarketId: item.supermarket_id,
      slug: item.slug,
      nameEn: item.name_en,
      nameAr: item.name_ar,
      emirate: item.emirate,
      area: item.area ?? "",
      addressLine: item.address_line ?? "",
      latitude: String(item.latitude),
      longitude: String(item.longitude),
      phone: item.phone ?? "",
      isActive: item.is_active,
    });
  }

  function reset() { setEditing(null); setForm(emptyForm); setMessage(null); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const payload = {
      supermarketId: form.supermarketId,
      slug: form.slug,
      nameEn: form.nameEn,
      nameAr: form.nameAr,
      emirate: form.emirate,
      area: form.area || null,
      addressLine: form.addressLine || null,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      phone: form.phone || null,
      isActive: form.isActive,
    };
    const url = editing ? `/api/admin/branches/${editing.id}` : "/api/admin/branches";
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
    if (!confirm("Delete this branch?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/branches/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editing ? "Edit branch" : "New branch"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Supermarket</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.supermarketId} onChange={(e) => setForm({ ...form, supermarketId: e.target.value })} required>
                <option value="">Select</option>
                {supermarkets.map((m) => <option key={m.id} value={m.id}>{marketName(m)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Slug</Label><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (EN)</Label><Input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (AR)</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5">
              <Label>Emirate</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={form.emirate} onChange={(e) => setForm({ ...form, emirate: e.target.value })}>
                {EMIRATES.map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Area</Label><Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Address</Label><Input value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Latitude</Label><Input value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Longitude</Label><Input value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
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
                <th className="px-4 py-3 text-start font-medium">Supermarket</th>
                <th className="px-4 py-3 text-start font-medium">Emirate</th>
                <th className="px-4 py-3 text-start font-medium">Active</th>
                <th className="px-4 py-3 text-start font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">{locale === "ar" ? item.name_ar : item.name_en}</td>
                  <td className="px-4 py-3 text-muted-foreground">{marketById.get(item.supermarket_id) ? (locale === "ar" ? marketById.get(item.supermarket_id)!.name_ar : marketById.get(item.supermarket_id)!.name_en) : item.supermarket_id}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.emirate}</td>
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