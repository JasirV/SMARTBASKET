import { getLocale, getTranslations } from "next-intl/server";
import { CategoryCard } from "@/components/catalog/category-card";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { CATEGORY_ICONS } from "../data/category-icons";
import { localized, SAMPLE_CATEGORIES } from "../data/sample-data";

export async function PopularCategories() {
  const t = await getTranslations("Home");
  const locale = await getLocale();

  return (
    <section
      id="categories"
      className="scroll-mt-8 border-b border-border bg-background py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-8">
        <SectionHeading
          eyebrow={t("categories.eyebrow")}
          title={t("categories.title")}
          subtitle={t("categories.subtitle")}
          badge={t("sampleBadge")}
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {SAMPLE_CATEGORIES.map((category) => {
            const query = localized(category.query, locale);
            return (
              <CategoryCard
                key={category.key}
                name={t(`categories.names.${category.key}`)}
                countLabel={t("categories.items", { count: category.items })}
                href={`/search?q=${encodeURIComponent(query)}`}
                icon={CATEGORY_ICONS[category.key]}
              />
            );
          })}
        </div>
      </Container>
    </section>
  );
}
