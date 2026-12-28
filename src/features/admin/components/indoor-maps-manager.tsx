"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  NavigationEdge,
  NavigationNode,
  ProductLocation,
  StoreMap,
  StoreSection,
} from "@/types/database";
import { FloorPlanEditor } from "./floor-plan-editor";

type Branch = { id: string; name_en: string; name_ar: string };
type Cat = { id: string; name_en: string; name_ar: string };
type ProductOption = { id: string; name_en: string; name_ar: string };

const emptyMap = { branchId: "", nameEn: "", nameAr: "", widthM: "", heightM: "", isActive: true };
const emptySection = { storeMapId: "", categoryId: "", nameEn: "", nameAr: "", code: "", sectionType: "aisle", x: "", y: "", width: "", height: "", displayOrder: "0" };

export function IndoorMapsManager({
  maps,
  branches,
  sections,
  categories,
  nodes,
  edges,
  productLocations,
  products,
}: {
  maps: StoreMap[];
  branches: Branch[];
  sections: StoreSection[];
  categories: Cat[];
  nodes: NavigationNode[];
  edges: NavigationEdge[];
  productLocations: ProductLocation[];
  products: ProductOption[];
}) {
  const t = useTranslations("Admin");
  const tErr = useTranslations("Admin.errors");
  const locale = useLocale();
  const router = useRouter();
  const [editingMap, setEditingMap] = useState<StoreMap | null>(null);
  const [mapForm, setMapForm] = useState(emptyMap);
  const [editingSection, setEditingSection] = useState<StoreSection | null>(null);
  const [sectionForm, setSectionForm] = useState(emptySection);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const branchName = (id: string) => {
    const b = branches.find((x) => x.id === id);
    if (!b) return id;
    return locale === "ar" ? b.name_ar : b.name_en;
  };
  const mapName = (id: string) => {
    const m = maps.find((x) => x.id === id);
    if (!m) return id;
    return locale === "ar" ? m.name_ar : m.name_en;
  };

  function startEditMap(item: StoreMap) {
    setEditingMap(item);
    setMapForm({
      branchId: item.branch_id,
      nameEn: item.name_en,
      nameAr: item.name_ar,
      widthM: item.width_m != null ? String(item.width_m) : "",
      heightM: item.height_m != null ? String(item.height_m) : "",
      isActive: item.is_active,
    });
  }
  function startEditSection(item: StoreSection) {
    setEditingSection(item);
    setSectionForm({
      storeMapId: item.store_map_id,
      categoryId: item.category_id ?? "",
      nameEn: item.name_en,
      nameAr: item.name_ar,
      code: item.code ?? "",
      sectionType: item.section_type,
      x: item.x != null ? String(item.x) : "",
      y: item.y != null ? String(item.y) : "",
      width: item.width != null ? String(item.width) : "",
      height: item.height != null ? String(item.height) : "",
      displayOrder: String(item.display_order),
    });
  }

  async function submitMap(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      branchId: mapForm.branchId,
      nameEn: mapForm.nameEn,
      nameAr: mapForm.nameAr,
      widthM: mapForm.widthM ? Number(mapForm.widthM) : null,
      heightM: mapForm.heightM ? Number(mapForm.heightM) : null,
      isActive: mapForm.isActive,
    };
    const url = editingMap ? `/api/admin/store-maps/${editingMap.id}` : "/api/admin/store-maps";
    const method = editingMap ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    setEditingMap(null); setMapForm(emptyMap);
    router.refresh();
  }

  async function submitSection(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const payload = {
      storeMapId: sectionForm.storeMapId,
      categoryId: sectionForm.categoryId || null,
      nameEn: sectionForm.nameEn,
      nameAr: sectionForm.nameAr,
      code: sectionForm.code || null,
      sectionType: sectionForm.sectionType,
      x: sectionForm.x ? Number(sectionForm.x) : null,
      y: sectionForm.y ? Number(sectionForm.y) : null,
      width: sectionForm.width ? Number(sectionForm.width) : null,
      height: sectionForm.height ? Number(sectionForm.height) : null,
      displayOrder: Number(sectionForm.displayOrder) || 0,
    };
    const url = editingSection ? `/api/admin/store-sections/${editingSection.id}` : "/api/admin/store-sections";
    const method = editingSection ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !data?.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    setMessage({ kind: "ok", text: t("users.saved") });
    setEditingSection(null); setSectionForm(emptySection);
    router.refresh();
  }

  async function removeMap(id: string) {
    if (!confirm("Delete this store map?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/store-maps/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  async function removeSection(id: string) {
    if (!confirm("Delete this section?")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/store-sections/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) { setMessage({ kind: "error", text: tErr("generic") }); return; }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editingMap ? "Edit store map" : "New store map"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submitMap} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Branch</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={mapForm.branchId} onChange={(e) => setMapForm({ ...mapForm, branchId: e.target.value })} required>
                <option value="">Select</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{branchName(b.id)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Name (EN)</Label><Input value={mapForm.nameEn} onChange={(e) => setMapForm({ ...mapForm, nameEn: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (AR)</Label><Input value={mapForm.nameAr} onChange={(e) => setMapForm({ ...mapForm, nameAr: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Width (m)</Label><Input value={mapForm.widthM} onChange={(e) => setMapForm({ ...mapForm, widthM: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Height (m)</Label><Input value={mapForm.heightM} onChange={(e) => setMapForm({ ...mapForm, heightM: e.target.value })} /></div>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={mapForm.isActive} onChange={(e) => setMapForm({ ...mapForm, isActive: e.target.checked })} /> Active</label>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editingMap ? "Save" : "Create"}</Button>
              {editingMap ? <Button type="button" variant="outline" onClick={() => { setEditingMap(null); setMapForm(emptyMap); }}>Cancel</Button> : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {maps.length > 0 ? (
        <FloorPlanEditor
          maps={maps}
          branches={branches}
          sections={sections}
          nodes={nodes}
          edges={edges}
          productLocations={productLocations}
          products={products}
        />
      ) : null}

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b border-border px-4 py-4"><CardTitle className="text-base">Store maps</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">Name</th>
                  <th className="px-4 py-3 text-start font-medium">Branch</th>
                  <th className="px-4 py-3 text-start font-medium">Active</th>
                  <th className="px-4 py-3 text-start font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {maps.map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{locale === "ar" ? m.name_ar : m.name_en}</td>
                    <td className="px-4 py-3 text-muted-foreground">{branchName(m.branch_id)}</td>
                    <td className="px-4 py-3">{m.is_active ? "Yes" : "No"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => startEditMap(m)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => removeMap(m.id)} disabled={busy}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {maps.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-4 py-5">
        <CardHeader><CardTitle className="text-base">{editingSection ? "Edit section" : "New section"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submitSection} className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label>Store map</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={sectionForm.storeMapId} onChange={(e) => setSectionForm({ ...sectionForm, storeMapId: e.target.value })} required>
                <option value="">Select</option>
                {maps.map((m) => <option key={m.id} value={m.id}>{mapName(m.id)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Category</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={sectionForm.categoryId} onChange={(e) => setSectionForm({ ...sectionForm, categoryId: e.target.value })}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{locale === "ar" ? c.name_ar : c.name_en}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Name (EN)</Label><Input value={sectionForm.nameEn} onChange={(e) => setSectionForm({ ...sectionForm, nameEn: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Name (AR)</Label><Input value={sectionForm.nameAr} onChange={(e) => setSectionForm({ ...sectionForm, nameAr: e.target.value })} required /></div>
            <div className="flex flex-col gap-1.5"><Label>Code</Label><Input value={sectionForm.code} onChange={(e) => setSectionForm({ ...sectionForm, code: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Type</Label>
              <select className="h-9 rounded-md border border-border bg-background px-3 text-sm" value={sectionForm.sectionType} onChange={(e) => setSectionForm({ ...sectionForm, sectionType: e.target.value })}>
                {["aisle","shelf","department","checkout","entrance","service"].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5"><Label>X</Label><Input value={sectionForm.x} onChange={(e) => setSectionForm({ ...sectionForm, x: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Y</Label><Input value={sectionForm.y} onChange={(e) => setSectionForm({ ...sectionForm, y: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Width</Label><Input value={sectionForm.width} onChange={(e) => setSectionForm({ ...sectionForm, width: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Height</Label><Input value={sectionForm.height} onChange={(e) => setSectionForm({ ...sectionForm, height: e.target.value })} /></div>
            <div className="flex flex-col gap-1.5"><Label>Display order</Label><Input value={sectionForm.displayOrder} onChange={(e) => setSectionForm({ ...sectionForm, displayOrder: e.target.value })} /></div>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : editingSection ? "Save" : "Create"}</Button>
              {editingSection ? <Button type="button" variant="outline" onClick={() => { setEditingSection(null); setSectionForm(emptySection); }}>Cancel</Button> : null}
            </div>
          </form>
          {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "mt-3 text-sm text-destructive" : "mt-3 text-sm text-success"}>{message.text}</p> : null}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b border-border px-4 py-4"><CardTitle className="text-base">Store sections</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">Name</th>
                  <th className="px-4 py-3 text-start font-medium">Map</th>
                  <th className="px-4 py-3 text-start font-medium">Type</th>
                  <th className="px-4 py-3 text-start font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sections.map((s) => (
                  <tr key={s.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-foreground">{locale === "ar" ? s.name_ar : s.name_en}</td>
                    <td className="px-4 py-3 text-muted-foreground">{mapName(s.store_map_id)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.section_type}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => startEditSection(s)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => removeSection(s.id)} disabled={busy}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {sections.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}