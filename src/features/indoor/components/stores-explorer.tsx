"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Crosshair, ExternalLink, MapPin, Navigation, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { useSelectedCity } from "@/hooks/use-selected-city";
import { ALL_UAE, EMIRATE_OPTIONS, emirateLabel, isCityId } from "@/lib/emirates";
import type { GeoPoint, StoreBranch } from "../types";
import {
  formatDistanceKm,
  googleDirectionsUrl,
  haversineKm,
  osmDirectionsUrl,
} from "../lib/geo";

const BranchLeafletMap = dynamic(
  () => import("./branch-leaflet-map").then((mod) => mod.BranchLeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-full min-h-80 w-full animate-pulse rounded-xl bg-muted" />
    ),
  },
);

interface StoresExplorerProps {
  initialBranches: StoreBranch[];
  demo: boolean;
}

export function StoresExplorer({ initialBranches, demo }: StoresExplorerProps) {
  const t = useTranslations("Stores");
  const locale = useLocale();
  const [city, setCity] = useSelectedCity();
  const [selectedId, setSelectedId] = useState<string | null>(
    initialBranches[0]?.id ?? null,
  );
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(false);

  const cityEmirate = isCityId(city)
    ? EMIRATE_OPTIONS.find((option) => option.id === city)?.value
    : undefined;

  const branches = useMemo(() => {
    const filtered = cityEmirate
      ? initialBranches.filter(
          (branch) =>
            branch.emirate.toLowerCase() === cityEmirate.toLowerCase(),
        )
      : initialBranches;
    if (!userLocation) return filtered;
    return [...filtered].sort(
      (a, b) =>
        haversineKm(userLocation, a) - haversineKm(userLocation, b),
    );
  }, [initialBranches, cityEmirate, userLocation]);

  const selectedBranch =
    branches.find((branch) => branch.id === selectedId) ??
    branches[0] ??
    null;

  const distanceFor = (branch: StoreBranch): number | null =>
    userLocation ? haversineKm(userLocation, branch) : null;

  function useMyLocation() {
    setLocationError(false);
    if (!("geolocation" in navigator)) {
      setLocationError(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setLocationError(true);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-foreground">{t("cityLabel")}</span>
          <select
            className="h-10 min-w-48 rounded-md border border-border bg-background px-3 text-sm"
            value={city}
            onChange={(event) => {
              const next = event.target.value;
              setCity(isCityId(next) ? next : ALL_UAE);
            }}
          >
            <option value={ALL_UAE}>{t("allCities")}</option>
            {EMIRATE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {emirateLabel(option.value, locale) ?? option.value}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {branches.length} {t("branches")}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={useMyLocation}
            disabled={locating}
          >
            <Crosshair aria-hidden="true" className="size-4" />
            {locating ? t("locating") : t("useLocation")}
          </Button>
        </div>
      </div>

      {locationError ? (
        <p role="alert" className="text-sm text-destructive">
          {t("locationError")}
        </p>
      ) : null}

      {branches.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("noBranches")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="h-[380px] overflow-hidden rounded-xl border border-border sm:h-[460px] lg:h-[600px]">
            <BranchLeafletMap
              branches={branches}
              selectedId={selectedBranch?.id ?? null}
              onSelect={setSelectedId}
              ariaLabel={t("mapLabel")}
            />
          </div>

          <div className="flex flex-col gap-4">
            {selectedBranch ? (
              <Card>
                <CardContent className="flex flex-col gap-3 pt-6">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-primary">
                        {locale === "ar"
                          ? selectedBranch.storeNameAr
                          : selectedBranch.storeNameEn}
                      </p>
                      <h2 className="text-lg font-bold text-foreground">
                        {locale === "ar"
                          ? selectedBranch.nameAr
                          : selectedBranch.nameEn}
                      </h2>
                    </div>
                    <Badge variant="outline">
                      {emirateLabel(selectedBranch.emirate, locale)}
                    </Badge>
                  </div>

                  <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                    {selectedBranch.addressLine ? (
                      <li className="flex items-start gap-2">
                        <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>{selectedBranch.addressLine}</span>
                      </li>
                    ) : null}
                    {selectedBranch.phone ? (
                      <li className="flex items-center gap-2">
                        <Phone aria-hidden="true" className="size-4 shrink-0 text-primary" />
                        <span dir="ltr">{selectedBranch.phone}</span>
                      </li>
                    ) : null}
                    {selectedBranch.openingHours ? (
                      <li className="text-xs">{selectedBranch.openingHours}</li>
                    ) : null}
                    {distanceFor(selectedBranch) !== null ? (
                      <li className="flex items-center gap-2 font-medium text-foreground">
                        <Navigation aria-hidden="true" className="size-4 shrink-0 text-primary" />
                        {t("distance")}:{" "}
                        {formatDistanceKm(distanceFor(selectedBranch) ?? 0, locale)}
                      </li>
                    ) : null}
                  </ul>

                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm">
                      <a
                        href={googleDirectionsUrl(selectedBranch, userLocation ?? undefined)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink aria-hidden="true" className="size-4" />
                        {t("googleMaps")}
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={osmDirectionsUrl(selectedBranch, userLocation ?? undefined)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink aria-hidden="true" className="size-4" />
                        {t("openStreetMap")}
                      </a>
                    </Button>
                  </div>

                  {selectedBranch.hasIndoorMap ? (
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/stores/${selectedBranch.id}`}>
                        {t("openIndoorMap")}
                      </Link>
                    </Button>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {t("noIndoorMap")}
                    </p>
                  )}
                </CardContent>
              </Card>
            ) : null}

            <ul className="flex flex-col gap-2">
              {branches.map((branch) => {
                const distance = distanceFor(branch);
                const active = branch.id === selectedBranch?.id;
                return (
                  <li key={branch.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(branch.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-start text-sm transition-colors ${
                        active
                          ? "border-primary bg-secondary text-foreground"
                          : "border-border bg-card hover:bg-accent"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {locale === "ar" ? branch.nameAr : branch.nameEn}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {locale === "ar" ? branch.storeNameAr : branch.storeNameEn}
                          {branch.area ? ` · ${branch.area}` : ""}
                        </span>
                      </span>
                      {distance !== null ? (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatDistanceKm(distance, locale)}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {demo ? `${t("demoNotice")} ` : ""}
        {t("attribution")}
      </p>
    </div>
  );
}
