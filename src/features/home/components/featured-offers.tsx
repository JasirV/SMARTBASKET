import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { OfferCard } from "@/components/catalog/offer-card";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { discountPercent, formatAed } from "@/lib/format";
import { CATEGORY_ICONS } from "../data/category-icons";
import { localized, SAMPLE_OFFERS } from "../data/sample-data";

export async function FeaturedOffers() {
  const t = await getTranslations("Home");
  const tCart = await getTranslations("Cart");
  const locale = await getLocale();

  return (
    <section
      id="offers"
      className="scroll-mt-8 border-b border-border bg-background py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-8">
        <SectionHeading
          eyebrow={t("offers.eyebrow")}
          title={t("offers.title")}
          subtitle={t("offers.subtitle")}
          badge={t("sampleBadge")}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/search">
                <span>{t("offers.action")}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 rtl:rotate-180"
                />
              </Link>
            </Button>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SAMPLE_OFFERS.map((offer) => {
            const name = localized(offer.product, locale);
            return (
              <OfferCard
                key={offer.id}
                name={name}
                unit={localized(offer.unit, locale)}
                supermarketName={localized(offer.supermarket, locale)}
                price={formatAed(offer.price, locale)}
                regularPrice={formatAed(offer.regularPrice, locale)}
                discountLabel={`-${discountPercent(offer.price, offer.regularPrice)}%`}
                validLabel={t("offers.valid")}
                sampleLabel={t("sampleBadge")}
                icon={CATEGORY_ICONS[offer.category]}
                cart={{
                  productId: offer.id,
                  nameEn: offer.product.en,
                  nameAr: offer.product.ar,
                  addLabel: tCart("add"),
                  addedLabel: tCart("added"),
                  addAriaLabel: tCart("addLabel", { name }),
                }}
              />
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">{t("offers.note")}</p>
      </Container>
    </section>
  );
}
