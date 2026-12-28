"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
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

type BranchOption = { id: string; name_en: string; name_ar: string };
type ProductOption = { id: string; name_en: string; name_ar: string };

interface FloorPlanEditorProps {
  maps: StoreMap[];
  branches: BranchOption[];
  sections: StoreSection[];
  nodes: NavigationNode[];
  edges: NavigationEdge[];
  productLocations: ProductLocation[];
  products: ProductOption[];
}

type Tool = "select" | "section" | "node" | "connect" | "product";

type DragState = {
  kind: "node" | "section";
  id: string;
  pointerStartX: number;
  pointerStartY: number;
  originX: number;
  originY: number;
  x: number;
  y: number;
};

type DrawState = { startX: number; startY: number; x: number; y: number };

const SECTION_TYPES = ["aisle", "shelf", "department", "checkout", "entrance", "service"] as const;
const NODE_TYPES = ["entrance", "exit", "waypoint", "junction", "checkout", "elevator", "stairs", "section"] as const;

const SECTION_COLORS: Record<string, { fill: string; stroke: string }> = {
  aisle: { fill: "#dbeafe", stroke: "#3b82f6" },
  department: { fill: "#dcfce7", stroke: "#16a34a" },
  shelf: { fill: "#fef3c7", stroke: "#d97706" },
  checkout: { fill: "#ede9fe", stroke: "#7c3aed" },
  entrance: { fill: "#fee2e2", stroke: "#dc2626" },
  service: { fill: "#f1f5f9", stroke: "#64748b" },
};

const NODE_COLORS: Record<string, string> = {
  entrance: "#dc2626",
  exit: "#dc2626",
  checkout: "#7c3aed",
  junction: "#0f766e",
  section: "#d97706",
  elevator: "#2563eb",
  stairs: "#2563eb",
  waypoint: "#475569",
};

function r2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function ProductLocationRow({
  location,
  sections,
  productName,
  locale,
  onChanged,
}: {
  location: ProductLocation;
  sections: StoreSection[];
  productName: string;
  locale: string;
  onChanged: () => void;
}) {
  const [shelf, setShelf] = useState(location.shelf_label ?? "");
  const [sectionId, setSectionId] = useState(location.store_section_id);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    await fetch(`/api/admin/product-locations/${location.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shelfLabel: shelf.trim() || null,
        storeSectionId: sectionId,
      }),
    });
    setBusy(false);
    onChanged();
  }

  async function remove() {
    if (!confirm(`Delete the location for ${productName}?`)) return;
    setBusy(true);
    await fetch(`/api/admin/product-locations/${location.id}`, { method: "DELETE" });
    setBusy(false);
    onChanged();
  }

  return (
    <li className="flex flex-col gap-1.5 rounded-md border border-border bg-surface p-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-foreground">{productName}</span>
        <Button size="sm" variant="ghost" onClick={remove} disabled={busy}>
          Delete
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-1.5">
        <select
          aria-label="Section"
          className="h-8 min-w-32 rounded-md border border-border bg-background px-2 text-xs"
          value={sectionId}
          onChange={(event) => setSectionId(event.target.value)}
        >
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.code ? `${section.code} · ` : ""}
              {locale === "ar" ? section.name_ar : section.name_en}
            </option>
          ))}
        </select>
        <Input
          aria-label="Shelf label"
          className="h-8 w-28 text-xs"
          placeholder="Shelf label"
          value={shelf}
          onChange={(event) => setShelf(event.target.value)}
        />
        <Button size="sm" variant="outline" onClick={save} disabled={busy}>
          {busy ? "..." : "Save"}
        </Button>
      </div>
    </li>
  );
}

/**
 * Interactive floor-plan editor.
 * Coordinates are metres on the store map, with the origin at the top left.
 * The SVG canvas shows the uploaded floor plan and edits sections, nodes,
 * walking paths, and product locations through the admin APIs.
 */
export function FloorPlanEditor({
  maps,
  branches,
  sections,
  nodes,
  edges,
  productLocations,
  products,
}: FloorPlanEditorProps) {
  const locale = useLocale();
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);

  const [selectedMapId, setSelectedMapId] = useState(maps[0]?.id ?? "");
  const [tool, setTool] = useState<Tool>("select");
  const [nodeType, setNodeType] = useState<string>("junction");
  const [nodeLabel, setNodeLabel] = useState("");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [shelfLabel, setShelfLabel] = useState("");
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [pendingRect, setPendingRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [newSection, setNewSection] = useState({ nameEn: "", nameAr: "", code: "", sectionType: "aisle" });
  const [drag, setDrag] = useState<DragState | null>(null);
  const [draw, setDraw] = useState<DrawState | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const storeMap = maps.find((map) => map.id === selectedMapId) ?? maps[0] ?? null;
  const width = storeMap?.width_m && storeMap.width_m > 0 ? storeMap.width_m : 40;
  const height = storeMap?.height_m && storeMap.height_m > 0 ? storeMap.height_m : 30;

  const mapSections = useMemo(
    () => (storeMap ? sections.filter((section) => section.store_map_id === storeMap.id) : []),
    [sections, storeMap],
  );
  const mapNodes = useMemo(
    () => (storeMap ? nodes.filter((node) => node.store_map_id === storeMap.id) : []),
    [nodes, storeMap],
  );
  const mapEdges = useMemo(
    () => (storeMap ? edges.filter((edge) => edge.store_map_id === storeMap.id) : []),
    [edges, storeMap],
  );
  const sectionIds = useMemo(() => new Set(mapSections.map((section) => section.id)), [mapSections]);
  const mapProductLocations = useMemo(
    () => productLocations.filter((location) => sectionIds.has(location.store_section_id)),
    [productLocations, sectionIds],
  );

  const nodeById = useMemo(() => new Map(mapNodes.map((node) => [node.id, node])), [mapNodes]);
  const sectionById = useMemo(
    () => new Map(mapSections.map((section) => [section.id, section])),
    [mapSections],
  );
  const productName = (id: string) => {
    const product = products.find((item) => item.id === id);
    if (!product) return id;
    return locale === "ar" ? product.name_ar : product.name_en;
  };
  const nodeLabelOf = (id: string) => {
    const node = nodeById.get(id);
    if (!node) return id;
    return node.label || `${node.node_type} (${r2(node.x)}, ${r2(node.y)})`;
  };

  const selectedSection = selectedSectionId ? sectionById.get(selectedSectionId) ?? null : null;
  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) ?? null : null;
  const [sectionDraft, setSectionDraft] = useState<{
    nameEn: string;
    nameAr: string;
    code: string;
    sectionType: string;
    x: string;
    y: string;
    width: string;
    height: string;
  } | null>(null);

  function selectSection(id: string) {
    const section = sectionById.get(id);
    if (!section) return;
    setSelectedSectionId(id);
    setSelectedNodeId(null);
    setSectionDraft({
      nameEn: section.name_en,
      nameAr: section.name_ar,
      code: section.code ?? "",
      sectionType: section.section_type,
      x: section.x != null ? String(section.x) : "",
      y: section.y != null ? String(section.y) : "",
      width: section.width != null ? String(section.width) : "",
      height: section.height != null ? String(section.height) : "",
    });
  }

  function pointFromEvent(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * width, 0, width),
      y: clamp(((event.clientY - rect.top) / rect.height) * height, 0, height),
    };
  }

  async function api(url: string, method: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => null);
      setBusy(false);
      if (!res.ok || !data?.ok) {
        setMessage({ kind: "error", text: data?.message || "The action failed." });
        return false;
      }
      setMessage({ kind: "ok", text: "Saved." });
      router.refresh();
      return true;
    } catch {
      setBusy(false);
      setMessage({ kind: "error", text: "The action failed." });
      return false;
    }
  }

  async function uploadFloorPlan(file: File) {
    if (!storeMap) return;
    setUploading(true);
    setMessage(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`/api/admin/store-maps/${storeMap.id}/floor-plan`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setMessage({ kind: "error", text: data?.message || "Upload failed." });
      } else {
        setMessage({ kind: "ok", text: "Floor plan uploaded." });
        router.refresh();
      }
    } catch {
      setMessage({ kind: "error", text: "Upload failed." });
    }
    setUploading(false);
  }

  async function createNode(x: number, y: number) {
    if (!storeMap) return;
    await api("/api/admin/navigation-nodes", "POST", {
      storeMapId: storeMap.id,
      nodeType,
      label: nodeLabel.trim() || null,
      x: r2(x),
      y: r2(y),
    });
  }

  async function placeProduct(section: StoreSection) {
    if (!productId) {
      setMessage({ kind: "error", text: "Select a product first." });
      return;
    }
    await api("/api/admin/product-locations", "POST", {
      productId,
      storeSectionId: section.id,
      shelfLabel: shelfLabel.trim() || null,
      isPrimary: true,
    });
  }

  async function connectNode(nodeId: string) {
    if (!storeMap) return;
    if (!connectFrom) {
      setConnectFrom(nodeId);
      setMessage({ kind: "ok", text: `Start node: ${nodeLabelOf(nodeId)}. Click the next node.` });
      return;
    }
    if (connectFrom === nodeId) {
      setConnectFrom(null);
      return;
    }
    const from = connectFrom;
    setConnectFrom(null);
    await api("/api/admin/navigation-edges", "POST", {
      storeMapId: storeMap.id,
      fromNodeId: from,
      toNodeId: nodeId,
    });
  }

  function onCanvasPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (!storeMap) return;
    const point = pointFromEvent(event);
    if (tool === "node") {
      void createNode(point.x, point.y);
      return;
    }
    if (tool === "section") {
      svgRef.current?.setPointerCapture(event.pointerId);
      setDraw({ startX: point.x, startY: point.y, x: point.x, y: point.y });
      return;
    }
    if (tool === "product") {
      const target = [...mapSections]
        .reverse()
        .find(
          (section) =>
            section.x != null &&
            section.y != null &&
            section.width != null &&
            section.height != null &&
            point.x >= section.x &&
            point.x <= section.x + section.width &&
            point.y >= section.y &&
            point.y <= section.y + section.height,
        );
      if (target) {
        void placeProduct(target);
      } else {
        setMessage({ kind: "error", text: "Click inside a store section." });
      }
      return;
    }
    if (tool === "select") {
      setSelectedSectionId(null);
      setSelectedNodeId(null);
      setSectionDraft(null);
    }
  }

  function onSectionPointerDown(section: StoreSection, event: React.PointerEvent<SVGGElement>) {
    if (tool === "select") {
      event.stopPropagation();
      if (section.x == null || section.y == null) return;
      selectSection(section.id);
      svgRef.current?.setPointerCapture(event.pointerId);
      const point = pointFromEvent(event);
      setDrag({
        kind: "section",
        id: section.id,
        pointerStartX: point.x,
        pointerStartY: point.y,
        originX: section.x,
        originY: section.y,
        x: section.x,
        y: section.y,
      });
    } else if (tool === "product") {
      event.stopPropagation();
      void placeProduct(section);
    }
  }

  function onNodePointerDown(node: NavigationNode, event: React.PointerEvent<SVGGElement>) {
    event.stopPropagation();
    if (tool === "connect") {
      void connectNode(node.id);
      return;
    }
    if (tool === "select") {
      setSelectedNodeId(node.id);
      setSelectedSectionId(null);
      setSectionDraft(null);
      svgRef.current?.setPointerCapture(event.pointerId);
      const point = pointFromEvent(event);
      setDrag({
        kind: "node",
        id: node.id,
        pointerStartX: point.x,
        pointerStartY: point.y,
        originX: node.x,
        originY: node.y,
        x: node.x,
        y: node.y,
      });
    }
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const point = pointFromEvent(event);
    if (draw) {
      setDraw({ ...draw, x: point.x, y: point.y });
      return;
    }
    if (!drag) return;
    const dx = point.x - drag.pointerStartX;
    const dy = point.y - drag.pointerStartY;
    if (drag.kind === "node") {
      setDrag({
        ...drag,
        x: clamp(drag.originX + dx, 0, width),
        y: clamp(drag.originY + dy, 0, height),
      });
    } else {
      const section = sectionById.get(drag.id);
      const sw = section?.width ?? 0;
      const sh = section?.height ?? 0;
      setDrag({
        ...drag,
        x: clamp(drag.originX + dx, 0, Math.max(0, width - sw)),
        y: clamp(drag.originY + dy, 0, Math.max(0, height - sh)),
      });
    }
  }

  function onPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    if (svgRef.current?.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId);
    }
    if (draw) {
      const x = Math.min(draw.startX, draw.x);
      const y = Math.min(draw.startY, draw.y);
      const w = Math.abs(draw.x - draw.startX);
      const h = Math.abs(draw.y - draw.startY);
      setDraw(null);
      if (w >= 1 && h >= 1) {
        setPendingRect({ x: r2(x), y: r2(y), width: r2(w), height: r2(h) });
        setNewSection({ nameEn: "", nameAr: "", code: "", sectionType: "aisle" });
        setSelectedSectionId(null);
        setSectionDraft(null);
      }
      return;
    }
    if (!drag) return;
    const current = drag;
    setDrag(null);
    const section = current.kind === "section" ? sectionById.get(current.id) : null;
    const node = current.kind === "node" ? nodeById.get(current.id) : null;
    const movedX = Math.abs(current.x - current.originX);
    const movedY = Math.abs(current.y - current.originY);
    if (movedX < 0.05 && movedY < 0.05) return;
    if (current.kind === "node" && node) {
      void api(`/api/admin/navigation-nodes/${current.id}`, "PATCH", {
        x: r2(current.x),
        y: r2(current.y),
      });
    } else if (current.kind === "section" && section) {
      void api(`/api/admin/store-sections/${current.id}`, "PATCH", {
        x: r2(current.x),
        y: r2(current.y),
      });
    }
  }

  async function createSection(event: React.FormEvent) {
    event.preventDefault();
    if (!storeMap || !pendingRect) return;
    const ok = await api("/api/admin/store-sections", "POST", {
      storeMapId: storeMap.id,
      nameEn: newSection.nameEn.trim(),
      nameAr: newSection.nameAr.trim(),
      code: newSection.code.trim() || null,
      sectionType: newSection.sectionType,
      x: pendingRect.x,
      y: pendingRect.y,
      width: pendingRect.width,
      height: pendingRect.height,
      displayOrder: mapSections.length + 1,
    });
    if (ok) {
      setPendingRect(null);
      setNewSection({ nameEn: "", nameAr: "", code: "", sectionType: "aisle" });
      setTool("select");
    }
  }

  async function saveSection(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedSection || !sectionDraft) return;
    await api(`/api/admin/store-sections/${selectedSection.id}`, "PATCH", {
      nameEn: sectionDraft.nameEn.trim(),
      nameAr: sectionDraft.nameAr.trim(),
      code: sectionDraft.code.trim() || null,
      sectionType: sectionDraft.sectionType,
      x: sectionDraft.x !== "" ? Number(sectionDraft.x) : null,
      y: sectionDraft.y !== "" ? Number(sectionDraft.y) : null,
      width: sectionDraft.width !== "" ? Number(sectionDraft.width) : null,
      height: sectionDraft.height !== "" ? Number(sectionDraft.height) : null,
    });
  }

  async function deleteSection(id: string) {
    if (!confirm("Delete this section? Product locations in it are deleted too.")) return;
    const ok = await api(`/api/admin/store-sections/${id}`, "DELETE");
    if (ok) {
      setSelectedSectionId(null);
      setSectionDraft(null);
    }
  }

  async function deleteNode(id: string) {
    if (!confirm("Delete this navigation node and its walking paths?")) return;
    const ok = await api(`/api/admin/navigation-nodes/${id}`, "DELETE");
    if (ok && selectedNodeId === id) setSelectedNodeId(null);
  }

  async function deleteEdge(id: string) {
    if (!confirm("Delete this walking path?")) return;
    await api(`/api/admin/navigation-edges/${id}`, "DELETE");
  }

  async function deleteSelectedNode() {
    if (!selectedNodeId) return;
    await deleteNode(selectedNodeId);
  }

  if (!storeMap) {
    return (
      <Card>
        <CardContent className="py-8 text-sm text-muted-foreground">
          Create a store map first, then open the floor-plan editor.
        </CardContent>
      </Card>
    );
  }

  const drawRect = draw
    ? {
        x: Math.min(draw.startX, draw.x),
        y: Math.min(draw.startY, draw.y),
        width: Math.abs(draw.x - draw.startX),
        height: Math.abs(draw.y - draw.startY),
      }
    : null;

  return (
    <Card className="gap-4 py-5">
      <CardHeader className="flex flex-col gap-3 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Floor-plan editor</CardTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="editor-map" className="text-xs text-muted-foreground">Store map</Label>
            <select
              id="editor-map"
              className="h-9 rounded-md border border-border bg-background px-2 text-sm"
              value={storeMap.id}
              onChange={(event) => {
                setSelectedMapId(event.target.value);
                setSelectedSectionId(null);
                setSelectedNodeId(null);
                setSectionDraft(null);
                setPendingRect(null);
                setConnectFrom(null);
              }}
            >
              {maps.map((map) => (
                <option key={map.id} value={map.id}>
                  {locale === "ar" ? map.name_ar : map.name_en}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {branches.find((branch) => branch.id === storeMap.branch_id)
            ? `${locale === "ar"
                ? branches.find((branch) => branch.id === storeMap.branch_id)?.name_ar
                : branches.find((branch) => branch.id === storeMap.branch_id)?.name_en} · `
            : ""}
          {width} m × {height} m · coordinates in metres, origin top left
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadFloorPlan(file);
                event.target.value = "";
              }}
            />
            {uploading ? "Uploading..." : storeMap.floor_plan_url ? "Replace floor plan" : "Upload floor plan"}
          </label>
          {storeMap.floor_plan_url ? (
            <span className="max-w-[220px] truncate text-xs text-muted-foreground">
              {storeMap.floor_plan_url}
            </span>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 px-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["select", "Select / move"],
              ["section", "Add section"],
              ["node", "Add node"],
              ["connect", "Connect path"],
              ["product", "Place product"],
            ] as [Tool, string][]
          ).map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={tool === value ? "default" : "outline"}
              onClick={() => {
                setTool(value);
                setConnectFrom(null);
                setPendingRect(null);
                if (value !== "select") {
                  setSelectedSectionId(null);
                  setSectionDraft(null);
                }
              }}
            >
              {label}
            </Button>
          ))}
          {busy ? <span className="text-xs text-muted-foreground">Working...</span> : null}
        </div>

        {message ? (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={message.kind === "error" ? "text-sm text-destructive" : "text-sm text-success"}
          >
            {message.text}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div
            className="overflow-hidden rounded-xl border border-border bg-surface"
            style={{ aspectRatio: `${width} / ${height}` }}
          >
            <svg
              ref={svgRef}
              viewBox={`0 0 ${width} ${height}`}
              className="h-full w-full touch-none select-none"
              role="img"
              aria-label="Floor plan editor canvas"
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <rect x={0} y={0} width={width} height={height} fill="#f8fafc" />
              {storeMap.floor_plan_url ? (
                <image
                  href={storeMap.floor_plan_url}
                  x={0}
                  y={0}
                  width={width}
                  height={height}
                  preserveAspectRatio="none"
                  opacity={0.9}
                />
              ) : null}

              {mapEdges.map((edge) => {
                const from = nodeById.get(edge.from_node_id);
                const to = nodeById.get(edge.to_node_id);
                if (!from || !to) return null;
                const active = connectFrom === edge.from_node_id || connectFrom === edge.to_node_id;
                return (
                  <line
                    key={edge.id}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={active ? "#059669" : "#64748b"}
                    strokeWidth={0.18}
                    strokeDasharray="0.5 0.4"
                  />
                );
              })}

              {mapSections.map((section) => {
                if (section.x == null || section.y == null || section.width == null || section.height == null) {
                  return null;
                }
                const color = SECTION_COLORS[section.section_type] ?? SECTION_COLORS.aisle;
                const dragging = drag?.kind === "section" && drag.id === section.id;
                const x = dragging && drag ? drag.x : section.x;
                const y = dragging && drag ? drag.y : section.y;
                const sw = section.width;
                const sh = section.height;
                const selected = selectedSectionId === section.id;
                const fontSize = Math.max(0.6, Math.min(1.25, sh * 0.34, sw * 0.14));
                const label = `${section.code ? `${section.code} · ` : ""}${locale === "ar" ? section.name_ar : section.name_en}`;
                return (
                  <g
                    key={section.id}
                    onPointerDown={(event) => onSectionPointerDown(section, event)}
                    className={tool === "select" || tool === "product" ? "cursor-pointer" : ""}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={sw}
                      height={sh}
                      rx={0.3}
                      fill={color.fill}
                      fillOpacity={0.4}
                      stroke={selected ? "#059669" : color.stroke}
                      strokeWidth={selected ? 0.28 : 0.12}
                    />
                    <text
                      x={x + sw / 2}
                      y={y + sh / 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={fontSize}
                      fontWeight={700}
                      fill="#1e293b"
                      pointerEvents="none"
                    >
                      {label.length > Math.max(8, Math.floor(sw * 1.6))
                        ? `${label.slice(0, Math.max(7, Math.floor(sw * 1.6)))}…`
                        : label}
                    </text>
                    {mapProductLocations
                      .filter((location) => location.store_section_id === section.id)
                      .map((location, index) => (
                        <circle
                          key={location.id}
                          cx={Math.min(x + sw - 0.5, x + 0.8 + (index % 8) * 1.15)}
                          cy={y + sh - 0.45}
                          r={0.28}
                          fill="#f59e0b"
                          stroke="#ffffff"
                          strokeWidth={0.07}
                          pointerEvents="none"
                        >
                          <title>{productName(location.product_id)}</title>
                        </circle>
                      ))}
                  </g>
                );
              })}

              {pendingRect ? (
                <rect
                  x={pendingRect.x}
                  y={pendingRect.y}
                  width={pendingRect.width}
                  height={pendingRect.height}
                  fill="#059669"
                  fillOpacity={0.15}
                  stroke="#059669"
                  strokeWidth={0.2}
                  strokeDasharray="0.6 0.4"
                />
              ) : null}

              {drawRect ? (
                <rect
                  x={drawRect.x}
                  y={drawRect.y}
                  width={drawRect.width}
                  height={drawRect.height}
                  fill="#059669"
                  fillOpacity={0.12}
                  stroke="#059669"
                  strokeWidth={0.2}
                  strokeDasharray="0.5 0.4"
                />
              ) : null}

              {mapNodes.map((node) => {
                const dragging = drag?.kind === "node" && drag.id === node.id;
                const x = dragging && drag ? drag.x : node.x;
                const y = dragging && drag ? drag.y : node.y;
                const selected = selectedNodeId === node.id;
                const isConnectStart = connectFrom === node.id;
                return (
                  <g
                    key={node.id}
                    onPointerDown={(event) => onNodePointerDown(node, event)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={selected || isConnectStart ? 0.62 : 0.45}
                      fill={NODE_COLORS[node.node_type] ?? "#475569"}
                      stroke={selected || isConnectStart ? "#059669" : "#ffffff"}
                      strokeWidth={selected || isConnectStart ? 0.22 : 0.1}
                    />
                    <text
                      x={x}
                      y={y - 0.85}
                      textAnchor="middle"
                      fontSize={0.85}
                      fontWeight={600}
                      fill="#0f172a"
                      pointerEvents="none"
                    >
                      {node.label || node.node_type}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-col gap-3 text-sm">
            {tool === "select" && selectedNode ? (
              <div className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-xs font-semibold text-foreground">Selected node</p>
                <p className="text-xs text-muted-foreground">
                  {selectedNode.label || selectedNode.node_type} · ({r2(selectedNode.x)}, {r2(selectedNode.y)})
                </p>
                <p className="text-xs text-muted-foreground">
                  Type: {selectedNode.node_type}
                  {selectedNode.store_section_id
                    ? ` · ${sectionById.get(selectedNode.store_section_id)?.name_en ?? "section"}`
                    : ""}
                </p>
                <p className="text-xs text-muted-foreground">Drag the node to move it.</p>
                <Button type="button" size="sm" variant="destructive" onClick={deleteSelectedNode} disabled={busy}>
                  Delete node
                </Button>
              </div>
            ) : null}

            {tool === "select" && selectedSection && sectionDraft ? (
              <form onSubmit={saveSection} className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-xs font-semibold text-foreground">Selected section</p>
                <Input
                  className="h-8 text-xs"
                  placeholder="Name (EN)"
                  value={sectionDraft.nameEn}
                  onChange={(event) => setSectionDraft({ ...sectionDraft, nameEn: event.target.value })}
                  required
                />
                <Input
                  className="h-8 text-xs"
                  placeholder="Name (AR)"
                  value={sectionDraft.nameAr}
                  onChange={(event) => setSectionDraft({ ...sectionDraft, nameAr: event.target.value })}
                  required
                />
                <div className="flex gap-2">
                  <Input
                    className="h-8 text-xs"
                    placeholder="Code"
                    value={sectionDraft.code}
                    onChange={(event) => setSectionDraft({ ...sectionDraft, code: event.target.value })}
                  />
                  <select
                    className="h-8 flex-1 rounded-md border border-border bg-background px-2 text-xs"
                    value={sectionDraft.sectionType}
                    onChange={(event) => setSectionDraft({ ...sectionDraft, sectionType: event.target.value })}
                  >
                    {SECTION_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["x", "y", "width", "height"] as const).map((field) => (
                    <Input
                      key={field}
                      className="h-8 text-xs"
                      placeholder={field}
                      value={sectionDraft[field]}
                      onChange={(event) => setSectionDraft({ ...sectionDraft, [field]: event.target.value })}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Drag the section to move it.</p>
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={busy}>Save</Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => deleteSection(selectedSection.id)}
                  >
                    Delete
                  </Button>
                </div>
              </form>
            ) : null}

            {pendingRect ? (
              <form onSubmit={createSection} className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-xs font-semibold text-foreground">
                  New section ({pendingRect.x}, {pendingRect.y}) · {pendingRect.width} × {pendingRect.height} m
                </p>
                <Input
                  className="h-8 text-xs"
                  placeholder="Name (EN)"
                  value={newSection.nameEn}
                  onChange={(event) => setNewSection({ ...newSection, nameEn: event.target.value })}
                  required
                />
                <Input
                  className="h-8 text-xs"
                  placeholder="Name (AR)"
                  value={newSection.nameAr}
                  onChange={(event) => setNewSection({ ...newSection, nameAr: event.target.value })}
                  required
                />
                <div className="flex gap-2">
                  <Input
                    className="h-8 text-xs"
                    placeholder="Code"
                    value={newSection.code}
                    onChange={(event) => setNewSection({ ...newSection, code: event.target.value })}
                  />
                  <select
                    className="h-8 flex-1 rounded-md border border-border bg-background px-2 text-xs"
                    value={newSection.sectionType}
                    onChange={(event) => setNewSection({ ...newSection, sectionType: event.target.value })}
                  >
                    {SECTION_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={busy}>Create section</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setPendingRect(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : null}

            {tool === "section" ? (
              <p className="rounded-md border border-border p-3 text-xs text-muted-foreground">
                Drag a rectangle on the floor plan. Set the name and type, then create the section.
              </p>
            ) : null}

            {tool === "node" ? (
              <div className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-xs font-semibold text-foreground">New navigation node</p>
                <select
                  className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                  value={nodeType}
                  onChange={(event) => setNodeType(event.target.value)}
                >
                  {NODE_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
                <Input
                  className="h-8 text-xs"
                  placeholder="Label (optional)"
                  value={nodeLabel}
                  onChange={(event) => setNodeLabel(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">Click on the floor plan to place the node.</p>
              </div>
            ) : null}

            {tool === "connect" ? (
              <div className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-xs font-semibold text-foreground">Connect two nodes</p>
                <p className="text-xs text-muted-foreground">
                  {connectFrom
                    ? `Start: ${nodeLabelOf(connectFrom)}. Click the next node.`
                    : "Click the first node, then the second node. Distance is calculated from the coordinates."}
                </p>
                {connectFrom ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => setConnectFrom(null)}>
                    Cancel
                  </Button>
                ) : null}
              </div>
            ) : null}

            {tool === "product" ? (
              <div className="flex flex-col gap-2 rounded-md border border-border p-3">
                <p className="text-xs font-semibold text-foreground">Place a product</p>
                <select
                  className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                >
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {locale === "ar" ? product.name_ar : product.name_en}
                    </option>
                  ))}
                </select>
                <Input
                  className="h-8 text-xs"
                  placeholder="Shelf label (optional)"
                  value={shelfLabel}
                  onChange={(event) => setShelfLabel(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">Click a section on the floor plan to place the product.</p>
              </div>
            ) : null}

            {tool === "select" && !selectedSection && !selectedNode ? (
              <p className="rounded-md border border-border p-3 text-xs text-muted-foreground">
                Click a section or node to select it. Drag to move it.
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground">Navigation nodes ({mapNodes.length})</p>
            <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
              {mapNodes.map((node) => (
                <li
                  key={node.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2 py-1.5 text-xs"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {node.label || node.node_type}
                    </span>
                    <span className="text-muted-foreground">
                      {node.node_type} · ({r2(node.x)}, {r2(node.y)})
                    </span>
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => deleteNode(node.id)} disabled={busy}>
                    Delete
                  </Button>
                </li>
              ))}
              {mapNodes.length === 0 ? <li className="text-xs text-muted-foreground">No nodes yet.</li> : null}
            </ul>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground">Walking paths ({mapEdges.length})</p>
            <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
              {mapEdges.map((edge) => (
                <li
                  key={edge.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2 py-1.5 text-xs"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {nodeLabelOf(edge.from_node_id)} ↔ {nodeLabelOf(edge.to_node_id)}
                    </span>
                    <span className="text-muted-foreground">
                      {edge.distance_m != null ? `${edge.distance_m} m` : "auto"}
                      {edge.is_bidirectional ? " · two-way" : " · one-way"}
                      {edge.is_accessible ? " · step-free" : ""}
                    </span>
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => deleteEdge(edge.id)} disabled={busy}>
                    Delete
                  </Button>
                </li>
              ))}
              {mapEdges.length === 0 ? <li className="text-xs text-muted-foreground">No paths yet.</li> : null}
            </ul>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground">
              Product locations ({mapProductLocations.length})
            </p>
            <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
              {mapProductLocations.map((location) => (
                <ProductLocationRow
                  key={`${location.id}-${location.store_section_id}-${location.shelf_label ?? ""}`}
                  location={location}
                  sections={mapSections}
                  productName={productName(location.product_id)}
                  locale={locale}
                  onChanged={() => router.refresh()}
                />
              ))}
              {mapProductLocations.length === 0 ? (
                <li className="text-xs text-muted-foreground">No product locations yet.</li>
              ) : null}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
