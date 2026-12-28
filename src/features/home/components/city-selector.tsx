"use client";

import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import { useSelectedCity } from "@/hooks/use-selected-city";
import { CITY_IDS } from "@/lib/emirates";
import { cn } from "@/lib/utils";
import { SAMPLE_CITY_STORES } from "../data/sample-data";

/**
 * UAE city selector. It shares the selected city with the header location
 * selector through browser storage.
 */
export function CitySelector() {
  const t = useTranslations("Home");
  const tEmirates = useTranslations("Emirates");
  const hydrated = useHydrated();
  const [selected, setSelected] = useSelectedCity();
  const current = hydrated ? selected : "all";

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CITY_IDS.map((cityId) => {
          const isSelected = current === cityId;
          return (
            <button
              key={cityId}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelected(isSelected ? "all" : cityId)}
              className={cn(
                "flex h-full flex-col items-start gap-2 rounded-xl border p-4 text-start transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
                isSelected
                  ? "border-primary bg-accent"
                  : "border-border bg-card hover:border-primary/50 hover:bg-accent/50",
              )}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex size-9 items-center justify-center rounded-lg",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-primary",
                  )}
                >
                  <MapPin className="size-4" />
                </span>
                {isSelected ? (
                  <Badge variant="secondary">{t("cities.selected")}</Badge>
                ) : null}
              </span>
              <span className="text-sm font-semibold text-foreground">
                {tEmirates(cityId)}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("cities.sampleCount", {
                  count: SAMPLE_CITY_STORES[cityId],
                })}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {current === "all"
            ? t("cities.allHint")
            : t("cities.selectedHint", { city: tEmirates(current) })}
        </p>
        {current !== "all" ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSelected("all")}
          >
            {t("cities.showAll")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
