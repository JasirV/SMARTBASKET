"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Supermarket } from "@/types/database";

type Item = Supermarket;

const emptyForm = {
  slug: "",
  nameEn: "",
  nameAr: "",
  descriptionEn: "",
  descriptionAr: "",
  logoUrl: "",
  websiteUrl: "",
  displayOrder: "0",
  isActive: true,
};

export function SupermarketsManager({ items }: { items: Item[] }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();

  const [editing, setEditing] = useState<Item | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function startEdit(item: Item) {
    setEditing(item);
    setForm({
      slug: item.slug,
      nameEn: item.name_en,
      nameAr: item.name_ar,
      descriptionEn: item.description_en ?? "",
      descriptionAr: item.description_ar ?? "",
      logoUrl: item.logo_url ?? "",
      websiteUrl: item.website_url ?? "",
      displayOrder: String(item.display_order),
      isActive: item.is_active,
    });
  }

  function reset() {
    setEditing(null);
    setForm(emptyForm);
    setMessage(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const payload = {
      slug: form.slug,
      nameEn: form.nameEn,
      nameAr: form.nameAr,
      descriptionEn: form.descriptionEn || null,
      descriptionAr: form.descriptionAr || null,
      logoUrl: form.logoUrl || null,
      websiteUrl: form.websiteUrl || null,
      displayOrder: Number(form.displayOrder) || 0,
      isActive: form.isActive,
    };

    const url = editing ? `/api/admin/supermarkets/${editing.id}` : "/api/admin/supermarkets";
    const method = editing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) {
      setMessage({ kind: "error", text: tErr("generic") });
      return;
    }
    setMessage({ kind: "ok", text: t("users.saved") });
    reset();
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this supermarket?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/supermarkets/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      setMessage({ kind: "error", text: tErr("generic") });
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader>
          <CardTitle className="text-base">
            {editing ? "Edit supermarket" : "New supermarket"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Slug</Label>
              <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Name (EN)</Label>
              <Input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Name (AR)</Label>
              <Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Display order</Label>
              <Input type="number" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Logo URL</Label>
              <Input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Website URL</Label>
              <Input value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} />
            </div>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active
            </label>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editing ? "Save" : "Create"}</Button>
              {editing ? <Button type="button" variant="outline" onClick={reset}>Cancel</Button> : null}
            </div>
          </form>
          {message ? (
            <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "mt-3 text-sm text-destructive" : "mt-3 text-sm text-success"}>
              {message.text}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-start font-medium">Name</th>
                <th className="px-4 py-3 text-start font-medium">Slug</th>
                <th className="px-4 py-3 text-start font-medium">Active</th>
                <th className="px-4 py-3 text-start font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {locale === "ar" ? item.name_ar : item.name_en}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{item.slug}</td>
                  <td className="px-4 py-3">
                    <span className={item.is_active ? "text-success" : "text-muted-foreground"}>
                      {item.is_active ? "Yes" : "No"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => startEdit(item)}>Edit</Button>
                      <Button size="sm" variant="destructive" onClick={() => remove(item.id)} disabled={busy}>Delete</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">No records.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}