"use client";

import { useId } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSelectedCity } from "@/hooks/use-selected-city";
import { CITY_IDS, isLocationId } from "@/lib/emirates";
import { cn } from "@/lib/utils";

/**
 * City and emirate selector. The choice is stored in the browser and shared
 * with the UAE city selector on the homepage.
 */
export function LocationSelector({ className }: { className?: string }) {
  const id = useId();
  const t = useTranslations("Location");
  const tEmirates = useTranslations("Emirates");
  const [city, setCity] = useSelectedCity();

  return (
    <div className={cn("relative min-w-0", className)}>
      <label htmlFor={id} className="sr-only">
        {t("selectLabel")}
      </label>
      <MapPin
        aria-hidden="true"
        className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <select
        id={id}
        value={city}
        onChange={(event) => {
          if (isLocationId(event.target.value)) {
            setCity(event.target.value);
          }
        }}
        className="h-11 w-full appearance-none rounded-md border border-input bg-surface ps-9 pe-9 text-sm font-medium text-foreground transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <option value="all">{tEmirates("allUae")}</option>
        {CITY_IDS.map((cityId) => (
          <option key={cityId} value={cityId}>
            {tEmirates(cityId)}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}
