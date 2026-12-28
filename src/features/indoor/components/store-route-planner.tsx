"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MapPinned, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { useHydrated } from "@/hooks/use-hydrated";
import { useCartStore } from "@/stores/cart-store";
import type { IndoorMapData, StoreBranch } from "../types";
import { formatRouteDistance } from "../lib/geo";
import { planRouteForProducts } from "../lib/routing";
import { IndoorMapCanvas } from "./indoor-map-canvas";

interface BranchMapResponse {
  ok?: boolean;
  branch?: StoreBranch;
  map?: IndoorMapData | null;
}

export function StoreRoutePlanner() {
  const t = useTranslations("CartRoute");
  const tIndoor = useTranslations("Indoor");
  const locale = useLocale();
  const hydrated = useHydrated();
  const items = useCartStore((state) => state.items);
  const [branches, setBranches] = useState<StoreBranch[]>([]);
  const [branchesLoaded, setBranchesLoaded] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [mapData, setMapData] = useState<IndoorMapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadBranches() {
      try {
        const res = await fetch("/api/stores/branches", { cache: "no-store" });
        const data = await res.json();
        if (!active) return;
        const mapped: StoreBranch[] = (data?.items ?? []).filter(
          (branch: StoreBranch) => branch.hasIndoorMap,
        );
        setBranches(mapped);
        setBranchesLoaded(true);

        const branchNames = new Set(
          useCartStore
            .getState()
            .items.map((item) => item.branchName)
            .filter(Boolean),
        );
        const match =
          mapped.find((branch) => branchNames.has(branch.nameEn)) ?? mapped[0];
        if (match) setSelectedBranchId(match.id);
      } catch {
        if (active) {
          setBranchesLoaded(true);
          setError(true);
        }
      }
    }
    if (hydrated) void loadBranches();
    return () => {
      active = false;
    };
  }, [hydrated]);

  useEffect(() => {
    if (!selectedBranchId) return;
    let active = true;
    async function loadMap() {
      setLoading(true);
      setError(false);
      setMapData(null);
      try {
        const res = await fetch(
          `/api/stores/branches/${selectedBranchId}/map`,
          { cache: "no-store" },
        );
        const data: BranchMapResponse = await res.json();
        if (!active) return;
        if (!res.ok || !data.map) {
          setMapData(null);
          return;
        }
        setMapData(data.map);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadMap();
    return () => {
      active = false;
    };
  }, [selectedBranchId]);

  const cartProductIds = useMemo(
    () => Array.from(new Set(items.map((item) => item.productId))),
    [items],
  );
  const itemNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      map.set(item.productId, locale === "ar" ? item.nameAr : item.nameEn);
    }
    return map;
  }, [items, locale]);

  const routeInfo = useMemo(() => {
    if (!mapData || cartProductIds.length === 0) return null;
    return planRouteForProducts(mapData, cartProductIds);
  }, [mapData, cartProductIds]);

  const route = routeInfo?.route ?? null;
  const nodeById = useMemo(
    () => new Map((mapData?.nodes ?? []).map((node) => [node.id, node])),
    [mapData],
  );
  const sectionById = useMemo(
    () => new Map((mapData?.sections ?? []).map((section) => [section.id, section])),
    [mapData],
  );
  const productById = useMemo(
    () =>
      new Map(
        (mapData?.productLocations ?? []).map((location) => [
          location.productId,
          location,
        ]),
      ),
    [mapData],
  );

  const routeStops = useMemo(() => {
    if (!route) return [];
    let order = 0;
    const stops: { x: number; y: number; label: string }[] = [];
    for (const leg of route.legs) {
      if (!leg.sectionId) continue;
      order += 1;
      const lastId = leg.pathNodeIds[leg.pathNodeIds.length - 1];
      const node = lastId ? nodeById.get(lastId) : undefined;
      if (node) stops.push({ x: node.x, y: node.y, label: String(order) });
    }
    return stops;
  }, [route, nodeById]);

  const selectedBranch = branches.find((branch) => branch.id === selectedBranchId);
  const missingNames = (routeInfo?.missingProductIds ?? []).map(
    (productId) => itemNameById.get(productId) ?? productId,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MapPinned aria-hidden="true" className="size-4 text-primary" />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{t("description")}</p>

        {!branchesLoaded ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : branches.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noMaps")}</p>
        ) : (
          <>
            <label className="flex max-w-md flex-col gap-1 text-sm">
              <span className="font-medium text-foreground">
                {t("branchLabel")}
              </span>
              <select
                className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                value={selectedBranchId}
                onChange={(event) => setSelectedBranchId(event.target.value)}
              >
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {(locale === "ar" ? branch.storeNameAr : branch.storeNameEn) +
                      " · " +
                      (locale === "ar" ? branch.nameAr : branch.nameEn)}
                  </option>
                ))}
              </select>
            </label>

            {loading ? (
              <p className="text-sm text-muted-foreground">
                {t("loadingMap")}
              </p>
            ) : null}
            {error || (!loading && !mapData) ? (
              <p role="alert" className="text-sm text-destructive">
                {t("loadError")}
              </p>
            ) : null}

            {mapData && route ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {tIndoor("totalDistance")}:{" "}
                    {formatRouteDistance(route.totalDistanceM, locale)}
                    {route.orderedSectionIds.length > 0
                      ? ` · ${tIndoor("stepCount", {
                          count: route.orderedSectionIds.length,
                        })}`
                      : ""}
                  </p>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/stores/${selectedBranchId}`}>
                      {t("openMap")}
                    </Link>
                  </Button>
                </div>

                {route.orderedSectionIds.length === 0 &&
                missingNames.length > 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("noMatches")}
                  </p>
                ) : null}

                <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
                  <IndoorMapCanvas
                    map={mapData.map}
                    sections={mapData.sections}
                    productLocations={mapData.productLocations}
                    routePoints={route.points}
                    routeStops={routeStops}
                    highlightSectionIds={route.orderedSectionIds}
                    locale={locale}
                    ariaLabel={tIndoor("floorPlan")}
                  />

                  <div className="flex flex-col gap-3 text-sm">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t("groupedBySection")}
                    </p>
                    <ol className="flex flex-col gap-2">
                      {route.legs.map((leg, index) => {
                        const section = leg.sectionId
                          ? sectionById.get(leg.sectionId)
                          : null;
                        if (!leg.sectionId || !section) return null;
                        return (
                          <li
                            key={`${leg.sectionId}-${index}`}
                            className="rounded-md border border-border bg-surface px-3 py-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-foreground">
                                {tIndoor("stop", { order: index + 1 })} ·{" "}
                                {section.code ? `${section.code} · ` : ""}
                                {locale === "ar" ? section.nameAr : section.nameEn}
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {formatRouteDistance(leg.distanceM, locale)}
                              </span>
                            </div>
                            <ul className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                              {leg.productIds.map((productId) => {
                                const location = productById.get(productId);
                                return (
                                  <li
                                    key={productId}
                                    className="flex justify-between gap-2"
                                  >
                                    <span>
                                      {itemNameById.get(productId) ??
                                        (locale === "ar"
                                          ? location?.productNameAr
                                          : location?.productNameEn)}
                                    </span>
                                    {location?.shelfLabel ? (
                                      <span>{location.shelfLabel}</span>
                                    ) : null}
                                  </li>
                                );
                              })}
                            </ul>
                          </li>
                        );
                      })}
                      {route.legs.map((leg, index) =>
                        leg.sectionId === null ? (
                          <li
                            key={`checkout-${index}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2"
                          >
                            <span className="font-medium text-foreground">
                              {tIndoor("checkoutStep")}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatRouteDistance(leg.distanceM, locale)}
                            </span>
                          </li>
                        ) : null,
                      )}
                    </ol>

                    {missingNames.length > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {t("missing", { items: missingNames.join(", ") })}
                      </p>
                    ) : null}
                    {route.unreachableSectionIds.length > 0 ? (
                      <p role="alert" className="text-xs text-destructive">
                        {tIndoor("unreachable")}
                      </p>
                    ) : null}
                    {route.orderedSectionIds.length > 0 ? (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Route aria-hidden="true" className="size-3.5" />
                        {selectedBranch
                          ? locale === "ar"
                            ? selectedBranch.nameAr
                            : selectedBranch.nameEn
                          : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              </>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
