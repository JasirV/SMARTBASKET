import { getLocale, getTranslations } from "next-intl/server";
import { Info, ShoppingBasket, Store, Tag } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SearchBar } from "@/components/search/search-bar";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { formatAed } from "@/lib/format";
import {
  localized,
  SAMPLE_BASKET,
  SAMPLE_BASKET_TOTAL,
} from "../data/sample-data";

const QUICK_LINKS = [
  { query: "milk", key: "quickMilk" },
  { query: "rice", key: "quickRice" },
  { query: "olive oil", key: "quickOil" },
] as const;

export async function Hero() {
  const t = await getTranslations("Hero");
  const tHome = await getTranslations("Home");
  const locale = await getLocale();

  return (
    <section className="border-b border-border bg-background">
      <Container className="grid gap-10 py-10 sm:py-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-12">
        <div className="flex flex-col items-start gap-5">
          <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
            <Store aria-hidden="true" className="size-3.5" />
            {t("badge")}
          </Badge>

          <h1 className="max-w-2xl text-3xl leading-[1.15] font-bold text-foreground sm:text-4xl lg:text-[2.75rem]">
            {t("title")}
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("subtitle")}
          </p>

          <SearchBar
            action={`/${locale}/search`}
            id="home-search"
            label={t("searchLabel")}
            placeholder={t("searchPlaceholder")}
            buttonLabel={t("searchButton")}
            size="lg"
            className="max-w-xl"
          />

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("quickTitle")}</span>
            {QUICK_LINKS.map((item) => (
              <Link
                key={item.key}
                href={`/search?q=${encodeURIComponent(item.query)}`}
                className="rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                {t(item.key)}
              </Link>
            ))}
          </div>

          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-primary"
            />
            <span>{t("disclaimer")}</span>
          </p>
        </div>

        <aside className="rounded-2xl border border-border bg-muted/60 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface text-primary"
              >
                <ShoppingBasket className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  {t("previewTitle")}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t("previewSubtitle")}
                </p>
              </div>
            </div>
            <Badge variant="outline" className="shrink-0 bg-surface">
              {tHome("sampleBadge")}
            </Badge>
          </div>

          <ul className="mt-5 flex flex-col divide-y divide-border rounded-xl border border-border bg-surface px-4">
            {SAMPLE_BASKET.map((line) => (
              <li
                key={line.product.en}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2 text-foreground">
                  <Tag
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                  <span className="truncate">
                    {localized(line.product, locale)}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-foreground">
                  {formatAed(line.price, locale)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between gap-3 px-1">
            <span className="text-sm font-medium text-foreground">
              {t("previewTotal")}
            </span>
            <span className="text-xl font-bold text-primary">
              {formatAed(SAMPLE_BASKET_TOTAL, locale)}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {t("previewNote")}
          </p>
        </aside>
      </Container>
    </section>
  );
}
