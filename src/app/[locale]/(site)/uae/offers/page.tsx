import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { Link } from "@/i18n/navigation";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import {
  EmiratePills,
  OfferCardSeo,
  SeoNotice,
} from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getActiveOffers,
  getEmirateSummaries,
  getProductBySlug,
  getStore,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import { formatSeoDate } from "@/features/seo/lib/dates";
import { buildCollectionPageJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import { seoLocalePath, seoPaths } from "@/features/seo/lib/urls";

export const instant = false;

interface OffersPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: OffersPageProps): Promise<Metadata> {
  const { locale } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const { catalog } = await getSeoCatalog();
  const hasOffers = getActiveOffers(catalog, new Date()).length > 0;

  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("offersTitle"),
    description: t("offersDescription"),
    path: seoPaths.offers(),
    index: hasOffers,
    keywords: ["UAE grocery offers", "supermarket offers UAE", "grocery deals UAE"],
  });
}

export default async function OffersPage({ params }: OffersPageProps) {
  const { locale } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();
  const activeOffers = getActiveOffers(catalog, now);
  const emirates = getEmirateSummaries(catalog, now).filter(
    (summary) => summary.activeOffers.length > 0,
  );

  const base = getSiteUrl();
  const collection = buildCollectionPageJsonLd({
    name: t("offersTitle"),
    description: t("offersDescription"),
    url: `${base}${seoLocalePath(locale, seoPaths.offers())}`,
    locale,
    items: activeOffers.flatMap((offer) => {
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
  });

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-8">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
            { name: t("offers"), path: seoPaths.offers() },
          ]}
        />
        <JsonLd data={collection} />

        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-primary">{t("uae")}</p>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {t("offersTitle")}
          </h1>
          <p className="max-w-2xl text-muted-foreground">{t("offersDescription")}</p>
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        {emirates.length > 0 ? (
          <EmiratePills
            emirates={emirates.map((summary) => ({
              slug: summary.slug,
              emirate: summary.emirate,
            }))}
            currentSlug={null}
          />
        ) : null}

        {activeOffers.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeOffers.map((offer) => (
              <OfferCardSeo key={offer.id} catalog={catalog} offer={offer} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground">
              {t("noActiveOffers")}
            </h2>
            <Link href={seoPaths.uae()} className="text-sm font-medium text-primary hover:underline">
              {t("browseCategories")}
            </Link>
          </div>
        )}

        {activeOffers.length > 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("validTo")}: {formatSeoDate(activeOffers[0].validTo, locale)}
          </p>
        ) : null}
      </Container>
    </section>
  );
}
