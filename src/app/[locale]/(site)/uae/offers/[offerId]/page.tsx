import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatAed } from "@/lib/format";
import { formatQuantity } from "@/lib/product-units";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import { OfferCardSeo, SeoNotice } from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getActiveOffersForStore,
  getBranchById,
  getCategory,
  getOfferById,
  getOfferState,
  getProductBySlug,
  getStore,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import { formatSeoDate } from "@/features/seo/lib/dates";
import { buildOfferPageJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import { seoLocalePath, seoPaths } from "@/features/seo/lib/urls";

export const instant = false;

interface OfferPageProps {
  params: Promise<{ locale: string; offerId: string }>;
}

function absoluteAsset(url: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//.test(url)) return url;
  return `${getSiteUrl()}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function generateMetadata({
  params,
}: OfferPageProps): Promise<Metadata> {
  const { locale, offerId } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const { catalog } = await getSeoCatalog();
  const now = new Date();
  const offer = getOfferById(catalog, offerId);
  if (!offer) {
    return { title: t("offersTitle"), robots: { index: false, follow: true } };
  }

  const state = getOfferState(catalog, offer, now);
  if (state === "unavailable") {
    return { title: t("offersTitle"), robots: { index: false, follow: true } };
  }

  const product = getProductBySlug(catalog, offer.productSlug);
  const store = getStore(catalog, offer.storeSlug);
  if (!product || !store) {
    return { title: t("offersTitle"), robots: { index: false, follow: true } };
  }

  const productName = localizeText(locale, product.nameEn, product.nameAr);
  const storeName = localizeText(locale, store.nameEn, store.nameAr);

  if (state === "expired") {
    return buildSeoMetadata({
      locale,
      siteName: tMeta("siteName"),
      title: t("expiredOfferTitle", { product: productName, store: storeName }),
      description: t("expiredOfferBody"),
      path: seoPaths.offer(offer.id),
      index: false,
    });
  }

  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("offerTitle", { product: productName, store: storeName }),
    description: t("offerDescription", {
      product: productName,
      price: formatAed(offer.offerPrice, locale),
      store: storeName,
      date: formatSeoDate(offer.validTo, locale),
    }),
    path: seoPaths.offer(offer.id),
    keywords: [
      `${productName} offer`,
      `${storeName} offers`,
      `${productName} price ${storeName}`,
    ],
    modifiedTime: offer.updatedAt,
  });
}

export default async function OfferPage({ params }: OfferPageProps) {
  const { locale, offerId } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tCart = await getTranslations({ locale, namespace: "Cart" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();

  const offer = getOfferById(catalog, offerId);
  if (!offer) notFound();
  const state = getOfferState(catalog, offer, now);
  if (state === "unavailable") notFound();

  const product = getProductBySlug(catalog, offer.productSlug);
  const store = getStore(catalog, offer.storeSlug);
  if (!product || !store) notFound();

  const productName = localizeText(locale, product.nameEn, product.nameAr);
  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const branch = getBranchById(catalog, offer.branchId);
  const branchName = branch
    ? localizeText(locale, branch.nameEn, branch.nameAr)
    : null;
  const category = product.categorySlug
    ? getCategory(catalog, product.categorySlug)
    : null;
  const categoryName = category
    ? localizeText(locale, category.nameEn, category.nameAr)
    : null;
  const offerName =
    localizeText(locale, offer.titleEn, offer.titleAr) ||
    `${productName} - ${storeName}`;
  const from = formatSeoDate(offer.validFrom, locale);
  const to = formatSeoDate(offer.validTo, locale);

  const base = getSiteUrl();
  const offerUrl = `${base}${seoLocalePath(locale, seoPaths.offer(offer.id))}`;
  const productUrl = `${base}${seoLocalePath(locale, seoPaths.product(product.slug))}`;
  const storeUrl = `${base}${seoLocalePath(locale, seoPaths.supermarket(store.slug))}`;
  const image = absoluteAsset(product.imageUrl);

  const breadcrumbs = [
    { name: t("home"), path: "" },
    { name: t("uae"), path: seoPaths.uae() },
    { name: t("offers"), path: seoPaths.offers() },
    { name: `${productName} - ${storeName}`, path: seoPaths.offer(offer.id) },
  ];

  if (state === "expired") {
    return (
      <section className="py-10 sm:py-14">
        <Container className="flex flex-col gap-8">
          <Breadcrumbs items={breadcrumbs} />

          <header className="flex flex-col gap-3">
            <Badge variant="outline" className="w-fit">
              {t("expiredBadge")}
            </Badge>
            <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
              {productName}
            </h1>
            <p className="text-sm text-muted-foreground">
              {offerName} ·{" "}
              <Link
                href={seoPaths.supermarket(store.slug)}
                className="text-primary hover:underline"
              >
                {storeName}
              </Link>
            </p>
          </header>

          <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-foreground">
              {t("expiredNotice")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("expiredOfferBody")}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href={seoPaths.offers()}>{t("backToOffers")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={seoPaths.product(product.slug)}>
                  {t("viewProduct")}
                </Link>
              </Button>
            </div>
          </div>

          <dl className="grid gap-4 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">{t("price")}</dt>
              <dd className="flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-bold text-muted-foreground line-through">
                  {formatAed(offer.offerPrice, locale)}
                </span>
                {offer.regularPrice !== null ? (
                  <span className="text-xs text-muted-foreground">
                    {t("price")}: {formatAed(offer.regularPrice, locale)}
                  </span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("validTo")}</dt>
              <dd className="font-medium text-foreground">{to}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("lastUpdated")}</dt>
              <dd className="font-medium text-foreground">
                {formatSeoDate(offer.updatedAt, locale)}
              </dd>
            </div>
          </dl>

          <nav className="flex flex-wrap gap-3 text-sm font-medium">
            <Link href={seoPaths.product(product.slug)} className="text-primary hover:underline">
              {t("viewProduct")}
            </Link>
            <Link href={seoPaths.supermarket(store.slug)} className="text-primary hover:underline">
              {t("viewStore")}
            </Link>
            <Link href={seoPaths.offers()} className="text-primary hover:underline">
              {t("offersLink")}
            </Link>
          </nav>
        </Container>
      </section>
    );
  }

  const jsonLd = buildOfferPageJsonLd({
    product: {
      name: productName,
      description: t("productDescription", { product: productName }),
      url: productUrl,
      sku: product.barcode ?? product.id,
      brand: product.brand,
      category: categoryName,
      image,
    },
    offer: {
      name: offerName,
      description: t("offerTitle", { product: productName, store: storeName }),
      url: offerUrl,
      price: offer.offerPrice,
      validFrom: offer.validFrom,
      validTo: offer.validTo,
      sellerName: storeName,
      sellerUrl: storeUrl,
    },
  });

  const moreOffers = getActiveOffersForStore(catalog, store.slug, now)
    .filter((item) => item.id !== offer.id)
    .slice(0, 3);
  const percent =
    offer.discountPercent ??
    (offer.regularPrice !== null && offer.regularPrice > offer.offerPrice
      ? Math.round((1 - offer.offerPrice / offer.regularPrice) * 100)
      : null);

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-8">
        <Breadcrumbs items={breadcrumbs} />
        <JsonLd data={jsonLd} />

        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={seoPaths.supermarket(store.slug)}
              className="text-sm font-semibold text-primary hover:underline"
            >
              {storeName}
            </Link>
            <Badge variant="default">{t("activeBadge")}</Badge>
            {percent !== null && percent > 0 ? (
              <Badge variant="default">{t("save", { percent })}</Badge>
            ) : null}
          </div>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {productName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {[
              product.brand,
              formatQuantity(product.quantity, product.unit, locale),
              offerName,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>

          <div className="mt-2 flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {t("offerDetails")}
              </span>
              <span className="flex flex-wrap items-baseline gap-2">
                <span className="text-3xl font-bold text-primary">
                  {formatAed(offer.offerPrice, locale)}
                </span>
                {offer.regularPrice !== null ? (
                  <span className="text-base text-muted-foreground line-through">
                    {formatAed(offer.regularPrice, locale)}
                  </span>
                ) : null}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("validRange", { from, to })}
              </span>
              <span className="text-xs text-muted-foreground">
                {branch && branchName ? (
                  <>
                    {t("branchOffer")}:{" "}
                    <Link
                      href={seoPaths.branch(store.slug, branch.slug)}
                      className="text-primary hover:underline"
                    >
                      {branchName}
                    </Link>
                  </>
                ) : (
                  t("chainWide")
                )}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href={seoPaths.product(product.slug)}>
                  {t("viewProduct")}
                </Link>
              </Button>
              <AddToCartButton
                productId={product.id}
                nameEn={product.nameEn}
                nameAr={product.nameAr}
                addLabel={tCart("add")}
                addedLabel={tCart("added")}
                addAriaLabel={tCart("addLabel", { name: productName })}
                supermarketName={storeName}
                branchName={branchName ?? undefined}
                price={offer.offerPrice}
                unit={product.unit}
                productQuantity={product.quantity}
              />
            </div>
          </div>
          {demo ? (
            <SeoNotice>
              <>{t("priceNote")}</>
            </SeoNotice>
          ) : (
            <p className="text-xs text-muted-foreground">{t("priceNote")}</p>
          )}
        </header>

        <section aria-labelledby="offer-details-heading" className="flex flex-col gap-4">
          <h2 id="offer-details-heading" className="text-2xl font-bold text-foreground">
            {t("offerDetails")}
          </h2>
          <dl className="grid gap-4 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">{t("validFrom")}</dt>
              <dd className="font-medium text-foreground">{from}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("validTo")}</dt>
              <dd className="font-medium text-foreground">{to}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("store")}</dt>
              <dd>
                <Link
                  href={seoPaths.supermarket(store.slug)}
                  className="font-medium text-primary hover:underline"
                >
                  {storeName}
                </Link>
              </dd>
            </div>
            {category && categoryName ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("category")}</dt>
                <dd>
                  <Link
                    href={seoPaths.category(category.slug)}
                    className="font-medium text-primary hover:underline"
                  >
                    {categoryName}
                  </Link>
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs text-muted-foreground">{t("lastUpdated")}</dt>
              <dd className="font-medium text-foreground">
                {formatSeoDate(offer.updatedAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("verification")}</dt>
              <dd className="font-medium text-foreground">
                {offer.verifiedAt
                  ? `${t("verified")}: ${formatSeoDate(offer.verifiedAt, locale)}`
                  : t("notVerified")}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3 text-sm font-medium">
            <Link href={seoPaths.product(product.slug)} className="text-primary hover:underline">
              {t("viewProduct")}
            </Link>
            <Link href={seoPaths.supermarket(store.slug)} className="text-primary hover:underline">
              {t("viewStore")}
            </Link>
            <Link href={seoPaths.offers()} className="text-primary hover:underline">
              {t("offersLink")}
            </Link>
          </div>
        </section>

        {moreOffers.length > 0 ? (
          <section aria-labelledby="more-offers-heading" className="flex flex-col gap-4">
            <h2 id="more-offers-heading" className="text-2xl font-bold text-foreground">
              {t("storeOffersTitle", { store: storeName })}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {moreOffers.map((item) => (
                <OfferCardSeo key={item.id} catalog={catalog} offer={item} />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </section>
  );
}
