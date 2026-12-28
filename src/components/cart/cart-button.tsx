"use client";

import { Minus, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useHydrated } from "@/hooks/use-hydrated";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { selectCartCount, useCartStore } from "@/stores/cart-store";

/**
 * Smart cart button. Opens a sheet with the temporary browser basket.
 * No checkout and no live prices.
 */
export function CartButton({ className }: { className?: string }) {
  const t = useTranslations("Cart");
  const locale = useLocale();
  const hydrated = useHydrated();
  const items = useCartStore((state) => state.items);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clear = useCartStore((state) => state.clear);
  const count = useCartStore(selectCartCount);
  const visibleCount = hydrated ? count : 0;
  const side = locale === "ar" ? "left" : "right";

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("relative", className)}
          aria-label={`${t("openLabel")}: ${t("totalItems", { count: visibleCount })}`}
          title={t("label")}
        >
          <ShoppingBasket aria-hidden="true" className="size-5" />
          {visibleCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute -end-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] leading-5 font-semibold text-primary-foreground"
            >
              {visibleCount > 99 ? "99+" : visibleCount}
            </span>
          ) : null}
        </Button>
      </SheetTrigger>
      <SheetContent
        side={side}
        closeLabel={t("close")}
        className="w-[90%] max-w-sm gap-0 p-0"
      >
        <SheetHeader className="border-b border-border pb-4">
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {!hydrated ? (
            <LoadingState label={t("loading")} variant="inline" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={ShoppingBasket}
              title={t("emptyTitle")}
              description={t("emptyBody")}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {items.map((item) => {
                const name = locale === "ar" ? item.nameAr : item.nameEn;
                return (
                  <li
                    key={`${item.productId}:${item.supermarketName ?? ""}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {name}
                      </p>
                      {item.supermarketName ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.supermarketName}
                        </p>
                      ) : null}
                      <p className="text-xs text-muted-foreground">
                        {t("quantityLabel", { count: item.quantity })}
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
                        <Minus aria-hidden="true" className="size-4" />
                      </Button>
                      <span
                        aria-live="polite"
                        className="w-7 text-center text-sm font-semibold"
                      >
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
                        <Plus aria-hidden="true" className="size-4" />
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
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-border px-6 py-4">
          <p className="text-xs text-muted-foreground">{t("sampleNote")}</p>
          {hydrated && items.length > 0 ? (
            <div className="flex flex-col gap-2">
              <Button asChild variant="default">
                <Link href="/cart">{t("viewCart") ?? "View cart"}</Link>
              </Button>
              <Button type="button" variant="outline" onClick={clear}>
                <Trash2 aria-hidden="true" className="size-4" />
                {t("clear")}
              </Button>
            </div>
          ) : (
            <Button asChild variant="default">
              <Link href="/cart">{t("viewCart") ?? "View cart"}</Link>
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
