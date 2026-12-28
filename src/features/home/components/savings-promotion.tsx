import { getLocale, getTranslations } from "next-intl/server";
import { BadgePercent, Search, ShoppingBasket } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatAed } from "@/lib/format";
import {
  localized,
  SAMPLE_BASKET,
  SAMPLE_BASKET_TOTAL,
} from "../data/sample-data";

export async function SavingsPromotion() {
  const t = await getTranslations("Home");
  const locale = await getLocale();

  return (
    <section id="savings" className="scroll-mt-8 bg-background py-12 sm:py-16">
      <Container>
        <div className="grid items-center gap-8 rounded-2xl bg-primary p-6 text-primary-foreground sm:p-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="flex flex-col items-start gap-4">
            <Badge className="gap-1.5 border-transparent bg-primary-foreground/15 text-primary-foreground">
              <BadgePercent aria-hidden="true" className="size-3.5" />
              {t("savings.badge")}
            </Badge>
            <h2 className="max-w-xl text-2xl leading-tight font-bold text-primary-foreground sm:text-3xl">
              {t("savings.title")}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
              {t("savings.body")}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                asChild
                className="bg-surface text-primary hover:bg-surface/90"
              >
                <Link href="/search">
                  <Search aria-hidden="true" className="size-4" />
                  {t("savings.cta")}
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link href="/#offers">{t("savings.secondary")}</Link>
              </Button>
            </div>
            <p className="text-xs text-primary-foreground/75">
              {t("savings.note")}
            </p>
          </div>

          <aside className="rounded-xl bg-surface p-5 text-foreground">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"
              >
                <ShoppingBasket className="size-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  {t("savings.exampleTitle")}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t("savings.exampleSubtitle")}
                </p>
              </div>
            </div>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {SAMPLE_BASKET.map((line) => (
                <li
                  key={line.product.en}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="truncate text-muted-foreground">
                    {localized(line.product, locale)}
                  </span>
                  <span className="shrink-0 font-medium text-foreground">
                    {formatAed(line.price, locale)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
              <span className="text-sm font-medium text-foreground">
                {t("savings.exampleTotal")}
              </span>
              <span className="text-lg font-bold text-primary">
                {formatAed(SAMPLE_BASKET_TOTAL, locale)}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {t("savings.exampleNote")}
            </p>
          </aside>
        </div>
      </Container>
    </section>
  );
}
