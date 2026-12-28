import { getTranslations } from "next-intl/server";
import { CheapestProducts } from "@/features/home/components/cheapest-products";
import { CitySelectorSection } from "@/features/home/components/city-selector-section";
import { FeaturedOffers } from "@/features/home/components/featured-offers";
import { Hero } from "@/features/home/components/hero";
import { LatestFlyers } from "@/features/home/components/latest-flyers";
import { PopularCategories } from "@/features/home/components/popular-categories";
import { PriceComparisonSection } from "@/features/home/components/price-comparison";
import { SavingsPromotion } from "@/features/home/components/savings-promotion";
import { buildHomeJsonLd } from "@/lib/seo";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata" });
  const jsonLd = buildHomeJsonLd(locale, {
    name: t("siteName"),
    description: t("description"),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Hero />
      <FeaturedOffers />
      <LatestFlyers />
      <PopularCategories />
      <CheapestProducts />
      <PriceComparisonSection />
      <SavingsPromotion />
      <CitySelectorSection />
    </>
  );
}
