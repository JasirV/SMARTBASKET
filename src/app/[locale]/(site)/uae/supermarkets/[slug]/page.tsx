import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { emirateLabel } from "@/lib/emirates";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import {
  BranchCardSeo,
  FlyerCardSeo,
  OfferCardSeo,
  ProductCardSeo,
  SeoNotice,
} from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getEmirateSummaries,
  getStoreSummary,
  latestIso,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import {
  buildItemListJsonLd,
  buildSupermarketJsonLd,
} from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import {
  emirateToSlug,
  seoLocalePath,
  seoPaths,
} from "@/features/seo/lib/urls";

export const instant = false;

interface SupermarketPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

function absoluteAsset(url: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//.test(url)) return url;
  return `${getSiteUrl()}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function generateMetadata({
  params,
}: SupermarketPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const { catalog } = await getSeoCatalog();
  const now = new Date();
  const summary = getStoreSummary(catalog, slug, now);

  if (!summary) {
    return { title: t("supermarkets"), robots: { index: false, follow: true } };
  }

  const name = localizeText(locale, summary.store.nameEn, summary.store.nameAr);
  const logo = absoluteAsset(summary.store.logoUrl);
  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("storeTitle", { store: name }),
    description: t("storeDescription", { store: name }),
    path: seoPaths.supermarket(summary.store.slug),
    keywords: [
      name,
      `${name} offers`,
      `${name} branches`,
      `${name} prices UAE`,
    ],
    images: logo ? [{ url: logo, alt: name }] : undefined,
    modifiedTime:
      latestIso(summary.activeOffers.map((offer) => offer.updatedAt)) ?? undefined,
  });
}

export default async function SupermarketPage({ params }: SupermarketPageProps) {
  const { locale, slug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();

  const summary = getStoreSummary(catalog, slug, now);
  if (!summary) notFound();
  const { store, branches, activeOffers, pricedProducts, activeFlyers } = summary;
  if (
    branches.length === 0 &&
    activeOffers.length === 0 &&
    pricedProducts.length === 0
  ) {
    notFound();
  }

  const name = localizeText(locale, store.nameEn, store.nameAr);
  const description =
    localizeText(locale, store.descriptionEn, store.descriptionAr) ||
    t("storeDescription", { store: name });
  const base = getSiteUrl();
  const pageUrl = `${base}${seoLocalePath(locale, seoPaths.supermarket(store.slug))}`;
  const logo = absoluteAsset(store.logoUrl);

  const organization = buildSupermarketJsonLd({
    name,
    description,
    url: pageUrl,
    logoUrl: logo,
    websiteUrl: store.websiteUrl,
  });
  const branchList = buildItemListJsonLd({
    name: `${name} - ${t("storeBranchesTitle")}`,
    url: pageUrl,
    items: branches.map((branch) => ({
      name: localizeText(locale, branch.nameEn, branch.nameAr),
      url: `${base}${seoLocalePath(locale, seoPaths.branch(store.slug, branch.slug))}`,
    })),
  });

  const emirateSlugs = new Map(
    getEmirateSummaries(catalog, now).map((item) => [item.emirate, item.slug]),
  );
  const storeEmirates = Array.from(
    new Set(branches.map((branch) => branch.emirate)),
  ).flatMap((emirate) => {
    const emirateSlug = emirateToSlug(emirate);
    if (!emirateSlug || !emirateSlugs.has(emirate)) return [];
    return [{ emirate, slug: emirateSlug }];
  });

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-10">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
            { name, path: seoPaths.supermarket(store.slug) },
          ]}
        />
        <JsonLd data={organization} />
        {branches.length > 0 ? <JsonLd data={branchList} /> : null}

        <header className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-primary">{t("supermarkets")}</p>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">{name}</h1>
          <p className="max-w-2xl text-muted-foreground">{description}</p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">
              {t("branchCount", { count: branches.length })}
            </Badge>
            <Badge variant="outline">
              {t("offerCount", { count: activeOffers.length })}
            </Badge>
            <Badge variant="outline">
              {t("productCount", { count: pricedProducts.length })}
            </Badge>
          </div>
          {store.websiteUrl ? (
            <a
              href={store.websiteUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="w-fit text-sm font-medium text-primary hover:underline"
            >
              {name}
            </a>
          ) : null}
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        {storeEmirates.length > 0 ? (
          <nav aria-label={t("emiratesNav")} className="flex flex-wrap gap-2">
            {storeEmirates.map((item) => {
              const label = emirateLabel(item.emirate, locale) ?? item.emirate;
              return (
                <Link
                  key={item.slug}
                  href={seoPaths.emirate(item.slug)}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        ) : null}

        {activeOffers.length > 0 ? (
          <section aria-labelledby="store-offers-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="store-offers-heading" className="text-2xl font-bold text-foreground">
                {t("storeOffersTitle", { store: name })}
              </h2>
              <Link href={seoPaths.offers()} className="text-sm font-medium text-primary hover:underline">
                {t("offersLink")}
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeOffers.map((offer) => (
                <OfferCardSeo key={offer.id} catalog={catalog} offer={offer} />
              ))}
            </div>
          </section>
        ) : null}

        <section aria-labelledby="store-branches-heading" className="flex flex-col gap-4">
          <h2 id="store-branches-heading" className="text-2xl font-bold text-foreground">
            {t("storeBranchesTitle")}
          </h2>
          {branches.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {branches.map((branch) => (
                <BranchCardSeo key={branch.id} catalog={catalog} branch={branch} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("noBranches")}</p>
          )}
        </section>

        {pricedProducts.length > 0 ? (
          <section aria-labelledby="store-products-heading" className="flex flex-col gap-4">
            <h2 id="store-products-heading" className="text-2xl font-bold text-foreground">
              {t("storeProductsTitle", { store: name })}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pricedProducts.slice(0, 12).map(({ product, summary: priceSummary }) => (
                <ProductCardSeo
                  key={product.slug}
                  product={product}
                  summary={priceSummary}
                />
              ))}
            </div>
          </section>
        ) : null}

        {activeFlyers.length > 0 ? (
          <section aria-labelledby="store-flyers-heading" className="flex flex-col gap-4">
            <h2 id="store-flyers-heading" className="text-2xl font-bold text-foreground">
              {t("storeFlyersTitle", { store: name })}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeFlyers.map((flyer) => (
                <FlyerCardSeo key={flyer.id} catalog={catalog} flyer={flyer} now={now} />
              ))}
            </div>
          </section>
        ) : null}

        <section aria-labelledby="store-about-heading" className="flex flex-col gap-2">
          <h2 id="store-about-heading" className="text-2xl font-bold text-foreground">
            {t("storeAbout", { store: name })}
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        </section>
      </Container>
    </section>
  );
}
