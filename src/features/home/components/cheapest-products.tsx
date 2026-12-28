import { getLocale, getTranslations } from "next-intl/server";
import { ProductCard } from "@/components/catalog/product-card";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { formatAed } from "@/lib/format";
import { CATEGORY_ICONS } from "../data/category-icons";
import { localized, SAMPLE_CHEAPEST_PRODUCTS } from "../data/sample-data";

export async function CheapestProducts() {
  const t = await getTranslations("Home");
  const tCart = await getTranslations("Cart");
  const locale = await getLocale();

  return (
    <section
      id="cheapest"
      className="scroll-mt-8 border-b border-border bg-muted/40 py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-8">
        <SectionHeading
          eyebrow={t("cheapest.eyebrow")}
          title={t("cheapest.title")}
          subtitle={t("cheapest.subtitle")}
          badge={t("sampleBadge")}
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SAMPLE_CHEAPEST_PRODUCTS.map((item) => {
            const name = localized(item.product, locale);
            return (
              <ProductCard
                key={item.id}
                name={name}
                unit={localized(item.unit, locale)}
                supermarketName={localized(item.supermarket, locale)}
                price={formatAed(item.price, locale)}
                regularPrice={formatAed(item.regularPrice, locale)}
                note={t("cheapest.lowest")}
                sampleLabel={t("sampleBadge")}
                icon={CATEGORY_ICONS[item.category]}
                cart={{
                  productId: item.id,
                  nameEn: item.product.en,
                  nameAr: item.product.ar,
                  addLabel: tCart("add"),
                  addedLabel: tCart("added"),
                  addAriaLabel: tCart("addLabel", { name }),
                }}
              />
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">{t("cheapest.note")}</p>
      </Container>
    </section>
  );
}
