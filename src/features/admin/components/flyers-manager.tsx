"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Flyer, FlyerPage } from "@/types/database";

type Market = { id: string; name_en: string; name_ar: string };

const toLocal = (iso: string) => (iso ? iso.slice(0, 16) : "");

const emptyFlyer = {
  supermarketId: "",
  titleEn: "",
  titleAr: "",
  descriptionEn: "",
  descriptionAr: "",
  status: "draft",
  validFrom: "",
  validTo: "",
  coverImageUrl: "",
  isActive: true,
};

const emptyPage = { flyerId: "", pageNumber: "1", imageUrl: "", widthPx: "", heightPx: "" };

export function FlyersManager({ items, supermarkets, pages }: { items: Flyer[]; supermarkets: Market[]; pages: FlyerPage[] }) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();

  const [editingFlyer, setEditingFlyer] = useState<Flyer | null>(null);
  const [flyerForm, setFlyerForm] = useState(emptyFlyer);
  const [pageForm, setPageForm] = useState(emptyPage);
  const [editingPage, setEditingPage] = useState<FlyerPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const marketName = (id: string) => {
    const m = supermarkets.find((x) => x.id === id);
    if (!m) return id;
    return locale === "ar" ? m.name_ar : m.name_en;
  };

  function startEditFlyer(item: Flyer) {
    setEditingFlyer(item);
    setFlyerForm({
      supermarketId: item.supermarket_id,
      titleEn: item.title_en,
      titleAr: item.title_ar,
      descriptionEn: item.description_en ?? "",
      descriptionAr: item.description_ar ?? "",
      status: item.status,
      validFrom: toLocal(item.valid_from),
      validTo: toLocal(item.valid_to),
      coverImageUrl: item.cover_image_url ?? "",
      isActive: true,
    });
  }

  function startEditPage(item: FlyerPage) {
    setEditingPage(item);
    setPageForm({
      flyerId: item.flyer_id,
      pageNumber: String(item.page_number),
      imageUrl: item.image_url ?? "",
      widthPx: item.width_px != null ? String(item.width_px) : "",
      heightPx: item.height_px != null ? String(item.height_px) : "",
    });
  }

  function resetFlyer() { setEditingFlyer(null); setFlyerForm(emptyFlyer); setMessage(null); }
  function resetPage() { setEditingPage(null); setPageForm(emptyPage); setMessage(null); }

  async function submitFlyer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      supermarketId: flyerForm.supermarketId,
      titleEn: flyerForm.titleEn,
      titleAr: flyerForm.titleAr,
      descriptionEn: flyerForm.descriptionEn || null,
      descriptionAr: flyerForm.descriptionAr || null,
      status: flyerForm.status,
      validFrom: new Date(flyerForm.validFrom).toISOString(),
      validTo: new Date(flyerForm.validTo).toISOString(),
      coverImageUrl: flyerForm.coverImageUrl || null,
    };
    const url = editingFlyer ? `/api/admin/flyers/${editingFlyer.id}` : "/api/admin/flyers";
    const method = editingFlyer ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    resetFlyer();
    router.refresh();
  }

  async function submitPage(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      flyerId: pageForm.flyerId,
      pageNumber: Number(pageForm.pageNumber) || 1,
      imageUrl: pageForm.imageUrl || null,
      widthPx: pageForm.widthPx ? Number(pageForm.widthPx) : null,
      heightPx: pageForm.heightPx ? Number(pageForm.heightPx) : null,
    };
    const url = editingPage ? `/api/admin/flyer-pages/${editingPage.id}` : "/api/admin/flyer-pages";
    const method = editingPage ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    resetPage();
    router.refresh();
  }

  async function removeFlyer(id: string) {
    if (!confirm("Delete this flyer?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/flyers/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  async function removePage(id: string) {
    if (!confirm("Delete this flyer page?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/flyer-pages/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  const flyerTitle = (id: string) => {
    const f = items.find((x) => x.id === id);
    if (!f) return id;
    return locale === "ar" ? f.title_ar : f.title_en;
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editingFlyer ? "Edit flyer" : "New flyer"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submitFlyer} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Supermarket</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={flyerForm.supermarketId} onChange={(e) => setFlyerForm({ ...flyerForm, supermarketId: e.target.value })} required>
                <option value="">Select</option>
                {supermarkets.map((m) => <option key={m.id} value={m.id}>{marketName(m.id)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Status</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={flyerForm.status} onChange={(e) => setFlyerForm({ ...flyerForm, status: e.target.value })}>
                <option value="draft">draft</option>
                <option value="published">published</option>
                <option value="archived">archived</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Title (EN)</Label><Input value={flyerForm.titleEn} onChange={(e) => setFlyerForm({ ...flyerForm, titleEn: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Title (AR)</Label><Input value={flyerForm.titleAr} onChange={(e) => setFlyerForm({ ...flyerForm, titleAr: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Valid from</Label><Input type="datetime-local" value={flyerForm.validFrom} onChange={(e) => setFlyerForm({ ...flyerForm, validFrom: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Valid to</Label><Input type="datetime-local" value={flyerForm.validTo} onChange={(e) => setFlyerForm({ ...flyerForm, validTo: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Cover image URL</Label><Input value={flyerForm.coverImageUrl} onChange={(e) => setFlyerForm({ ...flyerForm, coverImageUrl: e.target.value })} /></div>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editingFlyer ? "Save" : "Create"}</Button>
              {editingFlyer ? <Button type="button" variant="outline" onClick={resetFlyer}>Cancel</Button> : null}
            </div>
          </form>
          {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "mt-3 text-sm text-destructive" : "mt-3 text-sm text-success"}>{message.text}</p> : null}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b border-border px-4 py-4"><CardTitle className="text-base">Flyers</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">Title</th>
                  <th className="px-4 py-3 text-start font-medium">Supermarket</th>
                  <th className="px-4 py-3 text-start font-medium">Status</th>
                  <th className="px-4 py-3 text-start font-medium">Valid to</th>
                  <th className="px-4 py-3 text-start font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{locale === "ar" ? item.title_ar : item.title_en}</td>
                    <td className="px-4 py-3 text-muted-foreground">{marketName(item.supermarket_id)}</td>
                    <td className="px-4 py-3">{item.status}</td>
                    <td className="px-4 py-3 text-muted-foreground">{new Date(item.valid_to).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => startEditFlyer(item)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => removeFlyer(item.id)} disabled={busy}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editingPage ? "Edit flyer page" : "New flyer page"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submitPage} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Flyer</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={pageForm.flyerId} onChange={(e) => setPageForm({ ...pageForm, flyerId: e.target.value })} required>
                <option value="">Select</option>
                {items.map((f) => <option key={f.id} value={f.id}>{locale === "ar" ? f.title_ar : f.title_en}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Page number</Label><Input type="number" value={pageForm.pageNumber} onChange={(e) => setPageForm({ ...pageForm, pageNumber: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Image URL</Label><Input value={pageForm.imageUrl} onChange={(e) => setPageForm({ ...pageForm, imageUrl: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Width px</Label><Input type="number" value={pageForm.widthPx} onChange={(e) => setPageForm({ ...pageForm, widthPx: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Height px</Label><Input type="number" value={pageForm.heightPx} onChange={(e) => setPageForm({ ...pageForm, heightPx: e.target.value })} /></div>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editingPage ? "Save" : "Create"}</Button>
              {editingPage ? <Button type="button" variant="outline" onClick={resetPage}>Cancel</Button> : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b border-border px-4 py-4"><CardTitle className="text-base">Flyer pages</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">Flyer</th>
                  <th className="px-4 py-3 text-start font-medium">Page</th>
                  <th className="px-4 py-3 text-start font-medium">Image</th>
                  <th className="px-4 py-3 text-start font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pages.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{flyerTitle(p.flyer_id)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{p.page_number}</td>
                    <td className="px-4 py-3 text-muted-foreground truncate max-w-48">{p.image_url ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => startEditPage(p)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => removePage(p.id)} disabled={busy}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {pages.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}