import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { Link } from "@/i18n/navigation";
import { emirateLabel } from "@/lib/emirates";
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
  getEmirateSummaries,
  getEmirateSummary,
  getProductBySlug,
  getStore,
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

interface EmirateOffersPageProps {
  params: Promise<{ locale: string; emirate: string }>;
}

export async function generateMetadata({
  params,
}: EmirateOffersPageProps): Promise<Metadata> {
  const { locale, emirate } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const emirateName = emirateFromSlug(emirate);
  if (!emirateName) {
    return { title: t("offersTitle"), robots: { index: false, follow: true } };
  }
  await connection();
  const { catalog } = await getSeoCatalog();
  const summary = getEmirateSummary(catalog, emirate, new Date());
  const label = emirateLabel(emirateName, locale) ?? emirateName;
  const hasOffers = Boolean(summary && summary.activeOffers.length > 0);

  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("emirateOffersTitle", { emirate: label }),
    description: t("emirateOffersPageSubtitle", { emirate: label }),
    path: seoPaths.emirateOffers(emirate),
    index: hasOffers,
    keywords: [
      `${label} grocery offers`,
      `${label} supermarket offers`,
      `offers in ${label}`,
    ],
  });
}

export default async function EmirateOffersPage({
  params,
}: EmirateOffersPageProps) {
  const { locale, emirate } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const emirateName = emirateFromSlug(emirate);
  if (!emirateName) notFound();

  const now = new Date();
  const summary = getEmirateSummary(catalog, emirate, now);
  if (!summary || summary.activeOffers.length === 0) notFound();

  const label = emirateLabel(emirateName, locale) ?? emirateName;
  const emirates = getEmirateSummaries(catalog, now).filter(
    (item) => item.activeOffers.length > 0,
  );
  const base = getSiteUrl();
  const collection = buildCollectionPageJsonLd({
    name: t("emirateOffersTitle", { emirate: label }),
    description: t("emirateOffersPageSubtitle", { emirate: label }),
    url: `${base}${seoLocalePath(locale, seoPaths.emirateOffers(emirate))}`,
    locale,
    items: summary.activeOffers.flatMap((offer) => {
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
            { name: label, path: seoPaths.emirate(emirate) },
            { name: t("offers"), path: seoPaths.emirateOffers(emirate) },
          ]}
        />
        <JsonLd data={collection} />

        <header className="flex flex-col gap-2">
          <Link
            href={seoPaths.emirate(emirate)}
            className="w-fit text-sm font-semibold text-primary hover:underline"
          >
            {t("backToEmirate", { emirate: label })}
          </Link>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {t("emirateOffersTitle", { emirate: label })}
          </h1>
          <p className="max-w-2xl text-muted-foreground">
            {t("emirateOffersPageSubtitle", { emirate: label })}
          </p>
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        <EmiratePills
          emirates={emirates.map((item) => ({
            slug: item.slug,
            emirate: item.emirate,
          }))}
          currentSlug={emirate}
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summary.activeOffers.map((offer) => (
            <OfferCardSeo key={offer.id} catalog={catalog} offer={offer} />
          ))}
        </div>
      </Container>
    </section>
  );
}
