"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import type { StoreBranch } from "../types";

interface BranchLeafletMapProps {
  branches: StoreBranch[];
  selectedId: string | null;
  onSelect: (branchId: string) => void;
  ariaLabel: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function markerHtml(initials: string, selected: boolean): string {
  const background = selected ? "#d97706" : "#0f766e";
  const size = selected ? 34 : 28;
  return `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${background};color:#fff;font:700 12px/1 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)">${escapeHtml(initials)}</span>`;
}

/**
 * Leaflet + OpenStreetMap branch map.
 * Loaded on the client only. Uses div markers, not Leaflet's default images.
 */
export function BranchLeafletMap({
  branches,
  selectedId,
  onSelect,
  ariaLabel,
}: BranchLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const lastFitKeyRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;

    async function init() {
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;

      map = L.map(containerRef.current, {
        scrollWheelZoom: false,
        center: [24.45, 54.38],
        zoom: 7,
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
    }

    void init();

    return () => {
      cancelled = true;
      map?.remove();
      map = null;
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    async function renderMarkers() {
      const L = (await import("leaflet")).default;
      const map = mapRef.current;
      const layer = layerRef.current;
      if (cancelled || !map || !layer) return;

      layer.clearLayers();
      for (const branch of branches) {
        const initials = branch.storeNameEn
          .split(" ")
          .slice(0, 2)
          .map((word) => word[0])
          .join("")
          .toUpperCase();
        const marker = L.marker([branch.latitude, branch.longitude], {
          icon: L.divIcon({
            className: "",
            html: markerHtml(initials, branch.id === selectedId),
            iconSize: [34, 34],
            iconAnchor: [17, 17],
          }),
          title: branch.nameEn,
        });
        marker.on("click", () => onSelect(branch.id));
        marker.addTo(layer);
      }

      const fitKey = branches.map((branch) => branch.id).join(",");
      if (branches.length > 0 && fitKey !== lastFitKeyRef.current) {
        lastFitKeyRef.current = fitKey;
        const bounds = L.latLngBounds(
          branches.map((branch) => [branch.latitude, branch.longitude] as [number, number]),
        );
        map.fitBounds(bounds.pad(0.25), { maxZoom: 12 });
      }
      map.invalidateSize();
    }

    void renderMarkers();
    return () => {
      cancelled = true;
    };
  }, [ready, branches, selectedId, onSelect]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className="h-full min-h-80 w-full rounded-xl bg-muted"
    />
  );
}
