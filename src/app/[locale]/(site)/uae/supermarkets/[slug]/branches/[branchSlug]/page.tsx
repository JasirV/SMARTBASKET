import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { MapPin, Navigation } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { emirateLabel } from "@/lib/emirates";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import { OfferCardSeo, SeoNotice } from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getActiveOffersForStore,
  getBranchBySlug,
  getEmirateSummaries,
  getStore,
  latestIso,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import { buildGroceryStoreJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import {
  emirateToSlug,
  seoLocalePath,
  seoPaths,
} from "@/features/seo/lib/urls";

export const instant = false;

interface BranchPageProps {
  params: Promise<{ locale: string; slug: string; branchSlug: string }>;
}

export async function generateMetadata({
  params,
}: BranchPageProps): Promise<Metadata> {
  const { locale, slug, branchSlug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const { catalog } = await getSeoCatalog();
  const store = getStore(catalog, slug);
  const branch = getBranchBySlug(catalog, slug, branchSlug);

  if (!store || !branch) {
    return { title: t("branches"), robots: { index: false, follow: true } };
  }

  const now = new Date();
  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const branchName = localizeText(locale, branch.nameEn, branch.nameAr);
  const emirate = emirateLabel(branch.emirate, locale) ?? branch.emirate;
  const offers = getActiveOffersForStore(catalog, store.slug, now).filter(
    (offer) => offer.branchId === null || offer.branchId === branch.id,
  );

  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("branchTitle", {
      branch: branchName,
      store: storeName,
      emirate,
    }),
    description: t("branchDescription", {
      branch: branchName,
      store: storeName,
      emirate,
    }),
    path: seoPaths.branch(store.slug, branch.slug),
    keywords: [
      `${storeName} ${branchName}`,
      `${storeName} ${emirate}`,
      `${storeName} branch`,
    ],
    modifiedTime:
      latestIso(offers.map((offer) => offer.updatedAt)) ?? undefined,
  });
}

export default async function BranchPage({ params }: BranchPageProps) {
  const { locale, slug, branchSlug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();

  const store = getStore(catalog, slug);
  const branch = getBranchBySlug(catalog, slug, branchSlug);
  if (!store || !branch) notFound();

  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const branchName = localizeText(locale, branch.nameEn, branch.nameAr);
  const emirate = emirateLabel(branch.emirate, locale) ?? branch.emirate;
  const base = getSiteUrl();
  const pageUrl = `${base}${seoLocalePath(locale, seoPaths.branch(store.slug, branch.slug))}`;

  const offers = getActiveOffersForStore(catalog, store.slug, now).filter(
    (offer) => offer.branchId === null || offer.branchId === branch.id,
  );

  const jsonLd = buildGroceryStoreJsonLd({
    name: `${storeName} - ${branchName}`,
    description: t("branchDescription", {
      branch: branchName,
      store: storeName,
      emirate,
    }),
    url: pageUrl,
    telephone: branch.phone,
    address: {
      streetAddress: branch.addressLine,
      addressLocality: branch.area,
      addressRegion: emirate,
    },
    geo: { latitude: branch.latitude, longitude: branch.longitude },
    openingHours: branch.openingHours,
    parent: {
      name: storeName,
      url: `${base}${seoLocalePath(locale, seoPaths.supermarket(store.slug))}`,
    },
  });

  const googleDirections = `https://www.google.com/maps/dir/?api=1&destination=${branch.latitude},${branch.longitude}`;
  const osmDirections = `https://www.openstreetmap.org/?mlat=${branch.latitude}&mlon=${branch.longitude}#map=17/${branch.latitude}/${branch.longitude}`;
  const emirateSlug = emirateToSlug(branch.emirate);
  const hasEmiratePage = Boolean(
    emirateSlug &&
      getEmirateSummaries(catalog, now).some((item) => item.slug === emirateSlug),
  );

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-8">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
            { name: storeName, path: seoPaths.supermarket(store.slug) },
            { name: branchName, path: seoPaths.branch(store.slug, branch.slug) },
          ]}
        />
        <JsonLd data={jsonLd} />

        <header className="flex flex-col gap-3">
          <Link
            href={seoPaths.supermarket(store.slug)}
            className="w-fit text-sm font-semibold text-primary hover:underline"
          >
            {storeName}
          </Link>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {branchName}
          </h1>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{emirate}</Badge>
            {branch.area ? <Badge variant="outline">{branch.area}</Badge> : null}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button asChild>
              <a
                href={googleDirections}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Navigation aria-hidden="true" className="size-4" />
                {t("directionsGoogle")}
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={osmDirections} target="_blank" rel="noopener noreferrer">
                <MapPin aria-hidden="true" className="size-4" />
                {t("directionsOsm")}
              </a>
            </Button>
            {branch.hasIndoorMap ? (
              <Button asChild variant="outline">
                <Link href={`/stores/${branch.id}`}>{t("openIndoorMap")}</Link>
              </Button>
            ) : null}
          </div>
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        <section aria-labelledby="branch-details-heading" className="flex flex-col gap-4">
          <h2 id="branch-details-heading" className="text-2xl font-bold text-foreground">
            {t("branchDetails")}
          </h2>
          <dl className="grid gap-4 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {branch.addressLine ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("address")}</dt>
                <dd className="font-medium text-foreground">{branch.addressLine}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs text-muted-foreground">{t("emirate")}</dt>
              <dd className="font-medium text-foreground">
                {hasEmiratePage && emirateSlug ? (
                  <Link
                    href={seoPaths.emirate(emirateSlug)}
                    className="text-primary hover:underline"
                  >
                    {emirate}
                  </Link>
                ) : (
                  emirate
                )}
              </dd>
            </div>
            {branch.area ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("area")}</dt>
                <dd className="font-medium text-foreground">{branch.area}</dd>
              </div>
            ) : null}
            {branch.phone ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("phone")}</dt>
                <dd className="font-medium text-foreground" dir="ltr">
                  {branch.phone}
                </dd>
              </div>
            ) : null}
            {branch.openingHours ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("openingHours")}</dt>
                <dd className="font-medium text-foreground">{branch.openingHours}</dd>
              </div>
            ) : null}
          </dl>
          <div className="flex flex-wrap gap-3 text-sm font-medium">
            <Link
              href={seoPaths.supermarket(store.slug)}
              className="text-primary hover:underline"
            >
              {t("moreFromStore", { store: storeName })}
            </Link>
            {hasEmiratePage && emirateSlug ? (
              <Link
                href={seoPaths.emirate(emirateSlug)}
                className="text-primary hover:underline"
              >
                {t("browseEmirate", { emirate })}
              </Link>
            ) : null}
          </div>
        </section>

        {offers.length > 0 ? (
          <section aria-labelledby="branch-offers-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="branch-offers-heading" className="text-2xl font-bold text-foreground">
                {t("storeOffersTitle", { store: storeName })}
              </h2>
              <Link href={seoPaths.offers()} className="text-sm font-medium text-primary hover:underline">
                {t("offersLink")}
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {offers.map((offer) => (
                <OfferCardSeo key={offer.id} catalog={catalog} offer={offer} />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </section>
  );
}
