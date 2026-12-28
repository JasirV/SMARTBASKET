import { getLocale, getTranslations } from "next-intl/server";
import { PriceComparisonCard } from "@/components/catalog/price-comparison-card";
import { SupermarketCard } from "@/components/catalog/supermarket-card";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { formatAed } from "@/lib/format";
import { CATEGORY_ICONS } from "../data/category-icons";
import {
  localized,
  SAMPLE_COMPARISONS,
  SAMPLE_SUPERMARKETS,
} from "../data/sample-data";

export async function PriceComparisonSection() {
  const t = await getTranslations("Home");
  const locale = await getLocale();

  return (
    <section
      id="compare"
      className="scroll-mt-8 border-b border-border bg-background py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-8">
        <SectionHeading
          eyebrow={t("compare.eyebrow")}
          title={t("compare.title")}
          subtitle={t("compare.subtitle")}
          badge={t("sampleBadge")}
        />

        <div className="grid gap-4 lg:grid-cols-3">
          {SAMPLE_COMPARISONS.map((comparison) => {
            const prices = comparison.entries.map((entry) => entry.price);
            const lowest = Math.min(...prices);
            const highest = Math.max(...prices);

            return (
              <PriceComparisonCard
                key={comparison.id}
                name={localized(comparison.product, locale)}
                unit={localized(comparison.unit, locale)}
                icon={CATEGORY_ICONS[comparison.category]}
                lowestLabel={t("compare.lowest")}
                spreadLabel={t("compare.spread", {
                  amount: formatAed(highest - lowest, locale),
                })}
                sampleLabel={t("sampleBadge")}
                entries={comparison.entries.map((entry) => ({
                  supermarketName: localized(entry.supermarket, locale),
                  price: formatAed(entry.price, locale),
                  isLowest: entry.price === lowest,
                }))}
              />
            );
          })}
        </div>

        <div className="flex flex-col gap-4">
          <h3 className="text-lg font-semibold text-foreground">
            {t("compare.supermarketsTitle")}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_SUPERMARKETS.map((supermarket) => (
              <SupermarketCard
                key={supermarket.id}
                name={localized(supermarket.name, locale)}
                initials={supermarket.initials}
                branchesLabel={t("compare.branches", {
                  count: supermarket.branches,
                })}
                offersLabel={t("compare.offers", {
                  count: supermarket.offers,
                })}
                sampleLabel={t("sampleBadge")}
              />
            ))}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">{t("compare.note")}</p>
      </Container>
    </section>
  );
}
