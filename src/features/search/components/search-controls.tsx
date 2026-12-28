"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Search, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  OfferFilter,
  SearchFilterOptions,
  SearchQuery,
  SearchSort,
} from "../types";
import type { EmirateName } from "@/lib/emirates";
import type { ProductUnit } from "@/lib/product-units";
import { buildSearchHref, countActiveFilters, clearFiltersQuery } from "../lib/params";

interface SearchControlsProps {
  query: SearchQuery;
  filters: SearchFilterOptions;
  labels: {
    queryPlaceholder: string;
    searchButton: string;
    filters: string;
    clearFilters: string;
    emirate: string;
    supermarket: string;
    category: string;
    brand: string;
    unit: string;
    minPrice: string;
    maxPrice: string;
    offer: string;
    sort: string;
    offerAny: string;
    offerWith: string;
    offerWithout: string;
    all: string;
  };
}

const EMIRATES = [
  { value: "Abu Dhabi", label: "Abu Dhabi" },
  { value: "Dubai", label: "Dubai" },
  { value: "Sharjah", label: "Sharjah" },
  { value: "Ajman", label: "Ajman" },
  { value: "Umm Al Quwain", label: "Umm Al Quwain" },
  { value: "Ras Al Khaimah", label: "Ras Al Khaimah" },
  { value: "Fujairah", label: "Fujairah" },
];

export function SearchControls({ query, filters, labels }: SearchControlsProps) {
  const t = useTranslations("Search");
  const router = useRouter();
  const [text, setText] = useState(query.q);

  // Debounced search
  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (text.trim() === query.q.trim()) return;
      router.replace(buildSearchHref(query, { q: text.trim(), page: 1 }));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [text, query, router]);

  function update(overrides: Partial<SearchQuery>) {
    router.replace(buildSearchHref(query, { ...overrides, page: 1 }));
  }

  const activeFilters = countActiveFilters(query);

  return (
    <div className="flex flex-col gap-4">
      <form
        role="search"
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          router.replace(buildSearchHref(query, { q: text.trim(), page: 1 }));
        }}
      >
        <label htmlFor="search-input" className="sr-only">
          {labels.queryPlaceholder}
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="search-input"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={labels.queryPlaceholder}
            autoComplete="off"
            className="h-12 ps-10 bg-surface"
          />
        </div>
        <Button type="submit" size="lg" className="h-12 shrink-0">
          <Search className="size-4" aria-hidden="true" />
          {labels.searchButton}
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm font-medium text-muted-foreground">
          {labels.filters}
        </span>
        {activeFilters > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => router.replace(buildSearchHref(clearFiltersQuery(query)))}
          >
            {labels.clearFilters} ({activeFilters})
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {labels.emirate}
          <select
            value={query.emirate ?? ""}
            onChange={(e) =>
              update({ emirate: (e.target.value || null) as EmirateName | null })
            }
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="">{labels.all}</option>
            {EMIRATES.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {labels.supermarket}
          <select
            value={query.supermarket ?? ""}
            onChange={(e) => update({ supermarket: e.target.value || null })}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="">{labels.all}</option>
            {filters.supermarkets.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {labels.category}
          <select
            value={query.category ?? ""}
            onChange={(e) => update({ category: e.target.value || null })}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="">{labels.all}</option>
            {filters.categories.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {labels.brand}
          <select
            value={query.brand ?? ""}
            onChange={(e) => update({ brand: e.target.value || null })}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="">{labels.all}</option>
            {filters.brands.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {labels.unit}
          <select
            value={query.unit ?? ""}
            onChange={(e) =>
              update({ unit: (e.target.value || null) as ProductUnit | null })
            }
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="">{labels.all}</option>
            {filters.units.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {labels.offer}
          <select
            value={query.offer}
            onChange={(e) => update({ offer: e.target.value as OfferFilter })}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="any">{labels.offerAny}</option>
            <option value="with">{labels.offerWith}</option>
            <option value="without">{labels.offerWithout}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {labels.sort}
          <select
            value={query.sort}
            onChange={(e) => update({ sort: e.target.value as SearchSort })}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
          >
            <option value="relevance">{t("sortRelevance")}</option>
            <option value="lowest_price">{t("sortLowest")}</option>
            <option value="highest_price">{t("sortHighest")}</option>
            <option value="largest_discount">{t("sortDiscount")}</option>
            <option value="recently_updated">{t("sortRecent")}</option>
          </select>
        </label>

        <div className="flex gap-2">
          <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
            {labels.minPrice}
            <Input
              type="number"
              min="0"
              step="0.01"
              defaultValue={query.minPrice ?? ""}
              onBlur={(e) => {
                const v = e.target.value ? Number(e.target.value) : null;
                update({ minPrice: v });
              }}
              className="h-10 bg-surface"
            />
          </label>
          <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
            {labels.maxPrice}
            <Input
              type="number"
              min="0"
              step="0.01"
              defaultValue={query.maxPrice ?? ""}
              onBlur={(e) => {
                const v = e.target.value ? Number(e.target.value) : null;
                update({ maxPrice: v });
              }}
              className="h-10 bg-surface"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
