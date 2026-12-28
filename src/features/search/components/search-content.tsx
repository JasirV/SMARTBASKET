import { getLocale, getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { formatQuantity } from "@/lib/product-units";
import { emirateLabel } from "@/lib/emirates";
import { searchCatalog } from "../lib/search";
import { parseSearchQuery, buildSearchHref, pageWindow } from "../lib/params";
import { SearchControls } from "./search-controls";


function formatAed(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
  }).format(value);
}

function formatDateTime(value: string | null, locale: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(date);
}

interface SearchContentProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function SearchContent({ searchParams }: SearchContentProps) {
  const locale = await getLocale();
  const t = await getTranslations("Search");
  const raw = await searchParams;
  const query = parseSearchQuery(raw);

  const result = await searchCatalog(query);

  if (!result.ok) {
    return (
      <section className="py-14 sm:py-18">
        <Container className="flex max-w-3xl flex-col gap-6">
          <Badge variant="secondary">{t("eyebrow")}</Badge>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {t("title")}
          </h1>
          <p role="alert" className="text-sm text-destructive">
            {t("searchFailed")}
          </p>
        </Container>
      </section>
    );
  }

  const labels = {
    queryPlaceholder: t("queryPlaceholder") ?? t("emptyQuery"),
    searchButton: t("searchButton") ?? "Search",
    filters: t("filters") ?? "Filters",
    clearFilters: t("clear") ?? "Clear filters",
    emirate: t("emirate") ?? "Emirate",
    supermarket: t("supermarket") ?? "Supermarket",
    category: t("category") ?? "Category",
    brand: t("brand") ?? "Brand",
    unit: t("unit") ?? "Unit",
    minPrice: t("minPrice") ?? "Min price",
    maxPrice: t("maxPrice") ?? "Max price",
    offer: t("offer") ?? "Offer",
    sort: t("sort") ?? "Sort",
    offerAny: t("offerAny") ?? "Any",
    offerWith: t("offerWith") ?? "With offer",
    offerWithout: t("offerWithout") ?? "No offer",
    all: t("all") ?? "All",
  };

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Badge variant="secondary">{t("eyebrow")}</Badge>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {t("title")}
          </h1>
          <p className="text-muted-foreground">{t("subtitle")}</p>
          {result.isDemo ? (
            <p className="text-xs text-muted-foreground">
              {t("demoNotice") ?? "Sample data is shown. No live prices yet."}
            </p>
          ) : null}
        </div>

        <SearchControls
          query={query}
          filters={result.filters}
          labels={labels}
        />

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {result.total} {t("results") ?? "results"}
          </span>
          {query.q ? (
            <span>
              {t("queryLabel")}: {query.q}
            </span>
          ) : null}
        </div>

        {result.items.length === 0 ? (
          <EmptyState
            title={t("noResults") ?? "No products found"}
            description={t("noResultsBody") ?? "Try a different search or clear filters."}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((item) => {
              const displayName =
                locale === "ar" ? item.nameAr : item.nameEn;
              const secondaryName =
                locale === "ar" ? item.nameEn : item.nameAr;
              return (
                <Card key={item.productId} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex size-14 items-center justify-center rounded-lg bg-muted text-primary">
                      <span className="text-xs font-semibold">
                        {item.quantityLabel}
                      </span>
                    </div>
                    {item.isOffer ? (
                      <Badge variant="default">
                        {item.discountPercent !== null
                          ? `-${item.discountPercent}%`
                          : "Offer"}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      {item.supermarketName}
                    </p>
                    {item.brand ? (
                      <p className="text-xs text-muted-foreground">{item.brand}</p>
                    ) : null}
                    <h3 className="text-base font-semibold text-foreground">
                      {displayName}
                    </h3>
                    <p className="text-sm text-muted-foreground">{secondaryName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatQuantity(item.quantity, item.unit, locale)}
                      {item.branchName ? ` · ${item.branchName}` : ""}
                      {item.branchEmirate
                        ? ` · ${emirateLabel(item.branchEmirate, locale)}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-lg font-bold text-primary">
                      {formatAed(item.lowestPrice, locale)}
                    </span>
                    {item.isOffer && item.regularPrice !== null ? (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatAed(item.regularPrice, locale)}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                    <span>
                      {item.unitPriceBasis === "kg"
                        ? "AED/kg"
                        : item.unitPriceBasis === "l"
                          ? "AED/L"
                          : "AED/item"}
                      : {item.unitPrice.toFixed(2)}
                    </span>
                    {item.priceVerifiedAt ? (
                      <span>
                        {t("verifiedAt") ?? "Verified"}:{" "}
                        {formatDateTime(item.priceVerifiedAt, locale)}
                      </span>
                    ) : (
                      <span>{t("notVerified") ?? "Not verified"}</span>
                    )}
                    <span>
                      {t("updated") ?? "Updated"}:{" "}
                      {formatDateTime(item.lastUpdated, locale)}
                    </span>
                    <span>
                      {item.storeCount} {t("stores") ?? "stores"}
                    </span>
                  </div>

                  <div className="mt-auto pt-2">
                    <AddToCartButton
                      productId={item.productId}
                      nameEn={item.nameEn}
                      nameAr={item.nameAr}
                      addLabel={t("addToCart") ?? "Add to cart"}
                      addedLabel={t("added") ?? "Added"}
                      addAriaLabel={t("addToCart") ?? "Add to cart"}
                      className="w-full"
                      supermarketName={item.supermarketName}
                      branchName={item.branchName}
                      price={item.lowestPrice}
                      unit={item.unit}
                      productQuantity={item.quantity}
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {result.totalPages > 1 ? (
          <nav
            className="flex flex-wrap items-center justify-center gap-2"
            aria-label={t("pagination")}
          >
            {pageWindow(result.page, result.totalPages).map((entry, index) => {
              if (entry === "ellipsis") {
                return (
                  <span
                    key={`gap-${index}`}
                    aria-hidden="true"
                    className="px-1 text-sm text-muted-foreground"
                  >
                    …
                  </span>
                );
              }
              const isCurrent = entry === result.page;
              return (
                <Button
                  key={entry}
                  asChild
                  variant={isCurrent ? "default" : "outline"}
                  size="sm"
                >
                  <Link
                    href={buildSearchHref(query, { page: entry })}
                    aria-current={isCurrent ? "page" : undefined}
                    aria-label={t("pageLabel", { page: entry })}
                  >
                    {entry}
                  </Link>
                </Button>
              );
            })}
          </nav>
        ) : null}
      </Container>
    </section>
  );
}
