"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Copy, Share2, ShoppingBasket, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatQuantity } from "@/lib/product-units";
import { DEMO_STORES } from "@/features/search/data/demo-catalog";
import { optimizeCart } from "@/features/optimization/services/cart-optimization-service";
import { buildDemoPriceOptions } from "@/features/optimization/lib/demo-price-options";
import { StoreRoutePlanner } from "@/features/indoor/components/store-route-planner";
import type { BasketOption, OptimizationResult } from "@/features/optimization/types";
import {
  decodeCart,
  encodeCart,
  groupCartByStore,
  useCartStore,
} from "@/stores/cart-store";

function formatAed(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
  }).format(value);
}

export function CartPage() {
  const t = useTranslations("Cart");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const items = useCartStore((s) => s.items);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const clear = useCartStore((s) => s.clear);
  const [shareLink, setShareLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [maxStores, setMaxStores] = useState(3);
  const [preferred, setPreferred] = useState<string[]>([]);
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);

  function runOptimization() {
    setOptimization(
      optimizeCart({
        items,
        maxStores,
        preferredSupermarketIds: preferred.length > 0 ? preferred : undefined,
      }),
    );
  }

  // Restore shared cart from URL
  useEffect(() => {
    const shared = searchParams.get("share");
    if (!shared) return;
    const decoded = decodeCart(shared);
    if (decoded.length === 0) return;
    const store = useCartStore.getState();
    store.clear();
    for (const item of decoded) {
      store.addItem(
        {
          productId: item.productId,
          nameEn: item.nameEn,
          nameAr: item.nameAr,
          supermarketName: item.supermarketName ?? null,
          branchName: item.branchName ?? null,
          price: item.price ?? null,
          unit: item.unit ?? null,
          productQuantity: item.productQuantity ?? null,
        },
        item.quantity,
      );
    }
    // remove share param
    router.replace("/cart");
  }, [searchParams, router]);

  const groups = useMemo(() => groupCartByStore(items), [items]);
  const itemNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      map.set(item.productId, locale === "ar" ? item.nameAr : item.nameEn);
    }
    return map;
  }, [items, locale]);

  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalLines = items.length;
  const estimatedTotal = items.reduce(
    (sum, i) => sum + (i.price ?? 0) * i.quantity,
    0,
  );
  const stores = groups.size;
  // Lowest sample price per product, used only to show the possible saving.
  const lowestTotal = useMemo(() => {
    const productIds = Array.from(new Set(items.map((item) => item.productId)));
    const optionsByProduct = buildDemoPriceOptions(productIds);
    return items.reduce((sum, item) => {
      const options = optionsByProduct[item.productId] ?? [];
      const cheapest = options.reduce<number | null>(
        (min, option) =>
          option.available && (min === null || option.price < min)
            ? option.price
            : min,
        null,
      );
      return sum + (cheapest ?? item.price ?? 0) * item.quantity;
    }, 0);
  }, [items]);
  const savings = Math.max(0, estimatedTotal - lowestTotal);

  function handleShare() {
    const link = `${window.location.origin}/${locale}/cart?share=${encodeCart(items)}`;
    setShareLink(link);
    navigator.clipboard?.writeText(link).then(() => setCopied(true));
  }

  if (!hydrated) {
    return <LoadingState label={t("loading")} variant="page" />;
  }

  if (items.length === 0) {
    return (
      <section className="py-14 sm:py-18">
        <div className="container mx-auto max-w-3xl px-4">
          <EmptyState
            icon={ShoppingBasket}
            title={t("emptyTitle")}
            description={t("emptyBody")}
            action={
              <Button asChild>
                <Link href="/search">{t("continueShopping")}</Link>
              </Button>
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section className="py-10 sm:py-14">
      <div className="container mx-auto max-w-5xl px-4 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-foreground">{t("title")}</h1>
            <p className="text-muted-foreground">{t("description")}</p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/search">
              <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
              {t("continueShopping")}
            </Link>
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 flex flex-col gap-4">
            {Array.from(groups.entries()).map(([store, lines]) => (
              <Card key={store}>
                <CardHeader>
                  <CardTitle className="text-base">{store}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {lines.map((item) => {
                    const name = locale === "ar" ? item.nameAr : item.nameEn;
                    return (
                      <div
                        key={`${item.productId}-${item.supermarketName}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.unit ? formatQuantity(item.productQuantity ?? 1, item.unit, locale) : ""}
                            {item.branchName ? ` · ${item.branchName}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.price !== null && item.price !== undefined
                              ? `${formatAed(item.price, locale)} ${t("each")}`
                              : t("noPrice")}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label={t("decrease", { name })}
                            onClick={() =>
                              setQuantity(
                                item.productId,
                                item.quantity - 1,
                                item.supermarketName,
                              )
                            }
                          >
                            <span aria-hidden="true">−</span>
                          </Button>
                          <span className="w-7 text-center text-sm font-semibold">
                            {item.quantity}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label={t("increase", { name })}
                            onClick={() =>
                              setQuantity(
                                item.productId,
                                item.quantity + 1,
                                item.supermarketName,
                              )
                            }
                          >
                            <span aria-hidden="true">+</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("remove", { name })}
                            onClick={() =>
                              removeItem(item.productId, item.supermarketName)
                            }
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("summaryTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm">
                <div className="flex justify-between">
                  <span>{t("totalProducts")}</span>
                  <span className="font-semibold">{totalLines}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t("totalQuantity")}</span>
                  <span className="font-semibold">{totalQuantity}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t("storeVisits")}</span>
                  <span className="font-semibold">{stores}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t("estimatedTotal")}</span>
                  <span className="font-semibold">
                    {formatAed(estimatedTotal, locale)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t("lowestTotal")}</span>
                  <span className="font-semibold">
                    {formatAed(lowestTotal, locale)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t("savings")}</span>
                  <span className="font-semibold">
                    {formatAed(savings, locale)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {t("sampleNote")}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex flex-col gap-3 pt-6">
                <Button type="button" variant="outline" onClick={handleShare}>
                  <Share2 aria-hidden="true" className="size-4" />
                  {t("share")}
                </Button>
                {shareLink ? (
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      aria-label={t("shareLinkLabel")}
                      value={shareLink}
                      className="flex-1 rounded-md border border-border bg-surface px-2 py-1 text-xs"
                    />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => {
                        navigator.clipboard?.writeText(shareLink);
                        setCopied(true);
                      }}
                    >
                      <Copy aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                ) : null}
                {copied ? (
                  <p className="text-xs text-muted-foreground">{t("copied")}</p>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (confirm(t("clearConfirm"))) clear();
                  }}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {t("clear")}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("priceComparison")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-sm">
                <span>{t("maxStores")}</span>
                <select
                  className="rounded-md border border-border bg-surface px-2 py-1 text-sm"
                  value={maxStores}
                  onChange={(event) => setMaxStores(Number(event.target.value))}
                >
                  {[1, 2, 3, 4, 5].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-col gap-1 text-sm">
                <span>{t("preferredStores")}</span>
                <div className="flex flex-wrap gap-2">
                  {DEMO_STORES.map((store) => (
                    <label key={store.slug} className="flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={preferred.includes(store.slug)}
                        onChange={(event) => {
                          setPreferred((current) =>
                            event.target.checked
                              ? [...current, store.slug]
                              : current.filter((id) => id !== store.slug),
                          );
                        }}
                      />
                      {store.nameEn}
                    </label>
                  ))}
                </div>
              </div>
              <Button type="button" onClick={runOptimization}>
                {t("comparePrices")}
              </Button>
            </div>

            {optimization ? (
              <div className="flex flex-col gap-4">
                {optimization.options.map((option: BasketOption) => (
                  <div
                    key={option.id}
                    className="rounded-lg border border-border bg-surface p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-foreground">
                          {option.label}
                          {option.id === optimization.recommendedId
                            ? ` (${t("recommended")})`
                            : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t("storeCount", { count: option.storeCount })}
                          {option.isComplete
                            ? ` · ${t("allItemsFound")}`
                            : ` · ${t("missingItems")}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary">
                          {formatAed(option.totalCost, locale)}
                        </p>
                        {option.savingsVsSingleStore !== null && option.savingsVsSingleStore > 0 ? (
                          <p className="text-xs text-muted-foreground">
                            {t("save", {
                              amount: formatAed(
                                option.savingsVsSingleStore,
                                locale,
                              ),
                            })}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {option.missingProductIds.length > 0 ? (
                      <p className="mt-2 text-xs text-destructive">
                        {t("missing", {
                          items: option.missingProductIds
                            .map(
                              (productId) =>
                                itemNameById.get(productId) ?? productId,
                            )
                            .join(", "),
                        })}
                      </p>
                    ) : null}

                    <div className="mt-3 flex flex-col gap-3">
                      {option.stores.map((store) => (
                        <div key={`${store.supermarketId}-${store.branchId}`} className="rounded-md border border-border p-3">
                          <div className="flex items-center justify-between text-sm font-medium">
                            <span>
                              {store.supermarketName}
                              {store.branchName ? ` · ${store.branchName}` : ""}
                            </span>
                            <span>{formatAed(store.total, locale)}</span>
                          </div>
                          <ul className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
                            {store.items.map((line) => (
                              <li key={`${line.productId}-${line.chosen.branchId}`} className="flex justify-between gap-2">
                                <span>
                                  {locale === "ar" ? line.nameAr : line.nameEn} × {line.quantity}
                                </span>
                                <span>
                                  {formatAed(line.lineTotal, locale)}
                                  {line.chosen.isOffer ? t("offerTag") : ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                          {store.travelCost > 0 ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {t("travelCost", {
                                amount: formatAed(store.travelCost, locale),
                              })}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>

                    {option.priceTimestamp ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {t("priceTimestamp", { value: option.priceTimestamp })}
                      </p>
                    ) : null}
                  </div>
                ))}

                <p className="text-xs text-muted-foreground">
                  {optimization.limitations.join(" ")}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <StoreRoutePlanner />
      </div>
    </section>
  );
}
