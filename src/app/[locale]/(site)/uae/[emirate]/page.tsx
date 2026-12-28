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
  BranchCardSeo,
  OfferCardSeo,
  ProductCardSeo,
  SeoNotice,
  StoreCardSeo,
} from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getEmirateSummary,
  getProductBySlug,
  getStore,
  getStoreSummary,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import { buildCollectionPageJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import {
  emirateFromSlug,
  seoLocalePath,
  seoPaths,
} from "@/features/seo/lib/urls";

export const instant = false;

interface EmiratePageProps {
  params: Promise<{ locale: string; emirate: string }>;
}

export async function generateMetadata({
  params,
}: EmiratePageProps): Promise<Metadata> {
  const { locale, emirate } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const emirateName = emirateFromSlug(emirate);
  if (!emirateName) {
    return { title: t("emiratesTitle"), robots: { index: false, follow: true } };
  }
  const label = emirateLabel(emirateName, locale) ?? emirateName;
  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("emirateTitle", { emirate: label }),
    description: t("emirateDescription", { emirate: label }),
    path: seoPaths.emirate(emirate),
    keywords: [
      `${label} grocery offers`,
      `${label} supermarket prices`,
      `supermarkets in ${label}`,
    ],
  });
}

export default async function EmiratePage({ params }: EmiratePageProps) {
  const { locale, emirate } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const emirateName = emirateFromSlug(emirate);
  if (!emirateName) notFound();

  const now = new Date();
  const summary = getEmirateSummary(catalog, emirate, now);
  if (!summary) notFound();

  const label = emirateLabel(emirateName, locale) ?? emirateName;
  const base = getSiteUrl();
  const collection = buildCollectionPageJsonLd({
    name: t("emirateTitle", { emirate: label }),
    description: t("emirateDescription", { emirate: label }),
    url: `${base}${seoLocalePath(locale, seoPaths.emirate(emirate))}`,
    locale,
    items: [
      ...summary.branches.map((branch) => {
        const store = getStore(catalog, branch.storeSlug);
        return {
          name: `${store ? localizeText(locale, store.nameEn, store.nameAr) : branch.storeSlug} - ${localizeText(locale, branch.nameEn, branch.nameAr)}`,
          url: `${base}${seoLocalePath(locale, seoPaths.branch(branch.storeSlug, branch.slug))}`,
        };
      }),
      ...summary.activeOffers.flatMap((offer) => {
        const product = getProductBySlug(catalog, offer.productSlug);
        const store = getStore(catalog, offer.storeSlug);
        if (!product || !store) return [];
        return [
          {
            name: `${localizeText(locale, product.nameEn, product.nameAr)} - ${localizeText(locale, store.nameEn, store.nameAr)}`,
            url: `${base}${seoLocalePath(locale, seoPaths.offer(offer.id))}`,
          },
        ];
      }),
    ],
  });

  const stores = summary.storeSlugs.flatMap((storeSlug) => {
    const store = getStore(catalog, storeSlug);
    if (!store) return [];
    const storeSummary = getStoreSummary(catalog, store.slug, now);
    if (!storeSummary) return [];
    return [store];
  });

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-10">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
            { name: label, path: seoPaths.emirate(emirate) },
          ]}
        />
        <JsonLd data={collection} />

        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-primary">{t("emirate")}</p>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {t("emirateTitle", { emirate: label })}
          </h1>
          <p className="max-w-2xl text-muted-foreground">
            {t("emirateDescription", { emirate: label })}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {summary.activeOffers.length > 0 ? (
              <Button asChild>
                <Link href={seoPaths.emirateOffers(emirate)}>
                  {t("viewAllOffersForEmirate", { emirate: label })}
                  <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href={seoPaths.offers()}>{t("offersLink")}</Link>
            </Button>
          </div>
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        {summary.activeOffers.length > 0 ? (
          <section aria-labelledby="emirate-offers-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="emirate-offers-heading" className="text-2xl font-bold text-foreground">
                {t("emirateOffersTitle", { emirate: label })}
              </h2>
              <Button asChild variant="outline" size="sm">
                <Link href={seoPaths.emirateOffers(emirate)}>
                  {t("viewAllOffersForEmirate", { emirate: label })}
                  <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                </Link>
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {summary.activeOffers.slice(0, 6).map((offer) => (
                <OfferCardSeo key={offer.id} catalog={catalog} offer={offer} />
              ))}
            </div>
          </section>
        ) : null}

        {stores.length > 0 ? (
          <section aria-labelledby="emirate-stores-heading" className="flex flex-col gap-4">
            <h2 id="emirate-stores-heading" className="text-2xl font-bold text-foreground">
              {t("storesTitle")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stores.map((store) => (
                <StoreCardSeo key={store.slug} catalog={catalog} store={store} now={now} />
              ))}
            </div>
          </section>
        ) : null}

        {summary.branches.length > 0 ? (
          <section aria-labelledby="emirate-branches-heading" className="flex flex-col gap-4">
            <h2 id="emirate-branches-heading" className="text-2xl font-bold text-foreground">
              {t("storeBranchesTitle")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {summary.branches.map((branch) => (
                <BranchCardSeo key={branch.id} catalog={catalog} branch={branch} />
              ))}
            </div>
          </section>
        ) : null}

        {summary.pricedProducts.length > 0 ? (
          <section aria-labelledby="emirate-products-heading" className="flex flex-col gap-4">
            <h2 id="emirate-products-heading" className="text-2xl font-bold text-foreground">
              {t("productsTitle")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {summary.pricedProducts.slice(0, 12).map(({ product, summary: priceSummary }) => (
                <ProductCardSeo
                  key={product.slug}
                  product={product}
                  summary={priceSummary}
                />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </section>
  );
}
