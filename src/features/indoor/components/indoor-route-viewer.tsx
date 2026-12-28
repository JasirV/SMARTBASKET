"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Route, ShoppingBasket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHydrated } from "@/hooks/use-hydrated";
import { useCartStore } from "@/stores/cart-store";
import type { IndoorMapData, StoreBranch } from "../types";
import { formatRouteDistance } from "../lib/geo";
import { planRouteForProducts } from "../lib/routing";
import { IndoorMapCanvas } from "./indoor-map-canvas";

interface IndoorRouteViewerProps {
  branch: StoreBranch;
  mapData: IndoorMapData;
  demo: boolean;
}

export function IndoorRouteViewer({ branch, mapData, demo }: IndoorRouteViewerProps) {
  const t = useTranslations("Indoor");
  const locale = useLocale();
  const hydrated = useHydrated();
  const cartItems = useCartStore((state) => state.items);
  // Null selection means: use the cart products that exist in this store.
  const [selection, setSelection] = useState<string[] | null>(null);
  const cartSelected = useMemo(() => {
    if (!hydrated) return [];
    const available = new Set(
      mapData.productLocations.map((location) => location.productId),
    );
    return Array.from(new Set(cartItems.map((item) => item.productId))).filter(
      (productId) => available.has(productId),
    );
  }, [hydrated, cartItems, mapData.productLocations]);
  const selected = selection ?? cartSelected;

  function toggle(productId: string) {
    setSelection(
      selected.includes(productId)
        ? selected.filter((id) => id !== productId)
        : [...selected, productId],
    );
  }

  function selectCartItems() {
    setSelection(cartSelected);
  }

  const routeInfo = useMemo(() => {
    if (selected.length === 0) return null;
    return planRouteForProducts(mapData, selected);
  }, [mapData, selected]);

  const route = routeInfo?.route ?? null;
  const nodeById = useMemo(
    () => new Map(mapData.nodes.map((node) => [node.id, node])),
    [mapData.nodes],
  );
  const sectionById = useMemo(
    () => new Map(mapData.sections.map((section) => [section.id, section])),
    [mapData.sections],
  );
  const productById = useMemo(
    () =>
      new Map(
        mapData.productLocations.map((location) => [
          location.productId,
          location,
        ]),
      ),
    [mapData.productLocations],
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

  const sectionsWithProducts = mapData.sections.filter((section) =>
    mapData.productLocations.some((location) => location.sectionId === section.id),
  );
  const stopSectionIds = route?.orderedSectionIds ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-primary">
            {locale === "ar" ? branch.storeNameAr : branch.storeNameEn}
          </p>
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
            {locale === "ar" ? branch.nameAr : branch.nameEn}
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar" ? mapData.map.nameAr : mapData.map.nameEn}
          </p>
        </div>
        <Badge variant="outline">
          {mapData.map.widthM} m × {mapData.map.heightM} m
        </Badge>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-3">
          <IndoorMapCanvas
            map={mapData.map}
            sections={mapData.sections}
            productLocations={mapData.productLocations}
            routePoints={route?.points}
            routeStops={routeStops}
            highlightSectionIds={stopSectionIds}
            locale={locale}
            ariaLabel={t("floorPlan")}
          />
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-3 rounded-sm border border-blue-500 bg-blue-100" />
              {t("legendSection")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-0.5 w-4 bg-emerald-600" />
              {t("legendRoute")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-3 rounded-full bg-emerald-600" />
              {t("legendStop")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-amber-500" />
              {t("legendProduct")}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{t("sampleNote")}</p>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShoppingBasket aria-hidden="true" className="size-4 text-primary" />
                {t("products")}
              </CardTitle>
              {cartItems.length > 0 ? (
                <Button type="button" size="sm" variant="outline" onClick={selectCartItems}>
                  {t("fromCart")}
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-xs text-muted-foreground">{t("cartHint")}</p>
              {sectionsWithProducts.map((section) => (
                <fieldset key={section.id} className="flex flex-col gap-1.5">
                  <legend className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {section.code ? `${section.code} · ` : ""}
                    {locale === "ar" ? section.nameAr : section.nameEn}
                  </legend>
                  {mapData.productLocations
                    .filter((location) => location.sectionId === section.id)
                    .map((location) => (
                      <label
                        key={location.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selected.includes(location.productId)}
                            onChange={() => toggle(location.productId)}
                          />
                          <span>
                            {locale === "ar"
                              ? location.productNameAr
                              : location.productNameEn}
                          </span>
                        </span>
                        {location.shelfLabel ? (
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {location.shelfLabel}
                          </span>
                        ) : null}
                      </label>
                    ))}
                </fieldset>
              ))}
              {selected.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelection([])}
                >
                  {t("clear")}
                </Button>
              ) : null}
            </CardContent>
          </Card>

          {selected.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("emptySelection")}</p>
          ) : null}

          {route && routeInfo ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Route aria-hidden="true" className="size-4 text-primary" />
                  {t("route")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <p className="font-semibold text-foreground">
                  {t("totalDistance")}:{" "}
                  {formatRouteDistance(route.totalDistanceM, locale)}
                </p>
                {route.unreachableSectionIds.length > 0 ? (
                  <p role="alert" className="text-xs text-destructive">
                    {t("unreachable")}
                  </p>
                ) : null}
                <ol className="flex flex-col gap-2">
                  {route.legs.map((leg, index) => {
                    const section = leg.sectionId
                      ? sectionById.get(leg.sectionId)
                      : null;
                    const names = leg.productIds
                      .map((productId) => productById.get(productId))
                      .filter(Boolean)
                      .map((location) =>
                        locale === "ar"
                          ? location!.productNameAr
                          : location!.productNameEn,
                      );
                    return (
                      <li
                        key={`${leg.sectionId ?? "checkout"}-${index}`}
                        className="rounded-md border border-border bg-surface px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-foreground">
                            {leg.sectionId && section
                              ? `${t("stop", { order: index + 1 })} · ${
                                  locale === "ar" ? section.nameAr : section.nameEn
                                }`
                              : t("checkoutStep")}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatRouteDistance(leg.distanceM, locale)}
                          </span>
                        </div>
                        {names.length > 0 ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {names.join(locale === "ar" ? "، " : ", ")}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>
          ) : null}

          {demo ? (
            <p className="text-xs text-muted-foreground">{t("demoNote")}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
