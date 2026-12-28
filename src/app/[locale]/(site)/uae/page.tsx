import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { emirateLabel } from "@/lib/emirates";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import {
  CategoryCardSeo,
  FlyerCardSeo,
  OfferCardSeo,
  SeoNotice,
  StoreCardSeo,
} from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getActiveFlyers,
  getActiveOffers,
  getCategoriesWithProducts,
  getEmirateSummaries,
  getStoreSummary,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import { buildCollectionPageJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import { seoLocalePath, seoPaths } from "@/features/seo/lib/urls";

export const instant = false;

interface UaeHubPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: UaeHubPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("uaeTitle"),
    description: t("uaeSubtitle"),
    path: seoPaths.uae(),
    keywords: [
      "UAE supermarket offers",
      "grocery prices UAE",
      "supermarket branches UAE",
      "UAE grocery categories",
    ],
  });
}

export default async function UaeHubPage({ params }: UaeHubPageProps) {
  const { locale } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();

  const activeOffers = getActiveOffers(catalog, now);
  const emirates = getEmirateSummaries(catalog, now);
  const categories = getCategoriesWithProducts(catalog, now);
  const activeFlyers = getActiveFlyers(catalog, now);
  const stores = catalog.stores.filter((store) => {
    const summary = getStoreSummary(catalog, store.slug, now);
    return (
      summary !== null &&
      (summary.branches.length > 0 ||
        summary.activeOffers.length > 0 ||
        summary.pricedProducts.length > 0)
    );
  });

  if (activeOffers.length === 0 && emirates.length === 0 && categories.length === 0) {
    notFound();
  }

  const base = getSiteUrl();
  const collection = buildCollectionPageJsonLd({
    name: t("uaeTitle"),
    description: t("uaeSubtitle"),
    url: `${base}${seoLocalePath(locale, seoPaths.uae())}`,
    locale,
    items: [
      ...emirates.map((summary) => ({
        name: emirateLabel(summary.emirate, locale) ?? summary.emirate,
        url: `${base}${seoLocalePath(locale, seoPaths.emirate(summary.slug))}`,
      })),
      ...categories.map(({ category }) => ({
        name: localizeText(locale, category.nameEn, category.nameAr),
        url: `${base}${seoLocalePath(locale, seoPaths.category(category.slug))}`,
      })),
    ],
  });

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-10">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
          ]}
        />
        <JsonLd data={collection} />

        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-primary">{t("uae")}</p>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {t("uaeTitle")}
          </h1>
          <p className="max-w-2xl text-muted-foreground">{t("uaeSubtitle")}</p>
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        {emirates.length > 0 ? (
          <section aria-labelledby="emirates-heading" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="emirates-heading" className="text-2xl font-bold text-foreground">
                {t("emiratesTitle")}
              </h2>
              <p className="text-sm text-muted-foreground">{t("emiratesSubtitle")}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {emirates.map((summary) => {
                const label = emirateLabel(summary.emirate, locale) ?? summary.emirate;
                return (
                  <article
                    key={summary.slug}
                    className="flex h-full flex-col gap-2 rounded-xl border border-border bg-card p-4"
                  >
                    <h3 className="text-lg font-semibold text-foreground">{label}</h3>
                    <p className="text-xs text-muted-foreground">
                      {t("branchCount", { count: summary.branches.length })} ·{" "}
                      {t("offerCount", { count: summary.activeOffers.length })}
                    </p>
                    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm font-medium">
                      <Link
                        href={seoPaths.emirate(summary.slug)}
                        className="rounded-sm text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                      >
                        {t("browseEmirate", { emirate: label })}
                      </Link>
                      {summary.activeOffers.length > 0 ? (
                        <Link
                          href={seoPaths.emirateOffers(summary.slug)}
                          className="rounded-sm text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                        >
                          {t("emirateOffersLink", { emirate: label })}
                        </Link>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        {activeOffers.length > 0 ? (
          <section aria-labelledby="uae-offers-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="uae-offers-heading" className="text-2xl font-bold text-foreground">
                {t("allUaeOffersTitle")}
              </h2>
              <Button asChild variant="outline" size="sm">
                <Link href={seoPaths.offers()}>
                  {t("offersLink")}
                  <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                </Link>
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeOffers.slice(0, 6).map((offer) => (
                <OfferCardSeo key={offer.id} catalog={catalog} offer={offer} />
              ))}
            </div>
          </section>
        ) : null}

        {categories.length > 0 ? (
          <section aria-labelledby="uae-categories-heading" className="flex flex-col gap-4">
            <h2 id="uae-categories-heading" className="text-2xl font-bold text-foreground">
              {t("categoriesTitle")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map(({ category, products }) => (
                <CategoryCardSeo
                  key={category.slug}
                  category={category}
                  count={products.length}
                />
              ))}
            </div>
          </section>
        ) : null}

        {stores.length > 0 ? (
          <section aria-labelledby="uae-stores-heading" className="flex flex-col gap-4">
            <h2 id="uae-stores-heading" className="text-2xl font-bold text-foreground">
              {t("storesTitle")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stores.map((store) => (
                <StoreCardSeo key={store.slug} catalog={catalog} store={store} now={now} />
              ))}
            </div>
          </section>
        ) : null}

        {activeFlyers.length > 0 ? (
          <section aria-labelledby="uae-flyers-heading" className="flex flex-col gap-4">
            <h2 id="uae-flyers-heading" className="text-2xl font-bold text-foreground">
              {t("browseFlyers")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeFlyers.map((flyer) => (
                <FlyerCardSeo key={flyer.id} catalog={catalog} flyer={flyer} now={now} />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </section>
  );
}
