import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { emirateLabel } from "@/lib/emirates";
import { formatAed } from "@/lib/format";
import { formatQuantity } from "@/lib/product-units";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import {
  OfferCardSeo,
  ProductCardSeo,
  SeoNotice,
} from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getActiveOffersForProduct,
  getBranchById,
  getCategory,
  getPricesForProduct,
  getPricedProductsInCategory,
  getProductBySlug,
  getStore,
  localizeText,
  offerAppliesToEmirate,
  summarizeProductPrice,
} from "@/features/seo/lib/catalog-query";
import { formatSeoDate } from "@/features/seo/lib/dates";
import { buildProductJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import {
  EMIRATE_ENTRIES,
  seoLocalePath,
  seoPaths,
} from "@/features/seo/lib/urls";

export const instant = false;

interface ProductPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

function absoluteAsset(url: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//.test(url)) return url;
  return `${getSiteUrl()}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const { catalog } = await getSeoCatalog();
  const now = new Date();
  const product = getProductBySlug(catalog, slug);
  const summary = product
    ? summarizeProductPrice(catalog, product.slug, now)
    : null;

  if (!product || !summary) {
    return {
      title: t("products"),
      robots: { index: false, follow: true },
    };
  }

  const name = localizeText(locale, product.nameEn, product.nameAr);
  const category = product.categorySlug
    ? getCategory(catalog, product.categorySlug)
    : null;
  const categoryName = category
    ? localizeText(locale, category.nameEn, category.nameAr)
    : null;
  const image = absoluteAsset(product.imageUrl);

  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("productTitle", { product: name }),
    description: t("productDescription", { product: name }),
    path: seoPaths.product(product.slug),
    keywords: [
      name,
      ...(product.brand ? [product.brand] : []),
      ...(categoryName ? [categoryName] : []),
      "price in UAE",
      "UAE supermarket price",
    ],
    images: image
      ? [{ url: image, alt: name }]
      : undefined,
    modifiedTime: summary.lastUpdated,
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { locale, slug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tCart = await getTranslations({ locale, namespace: "Cart" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();

  const product = getProductBySlug(catalog, slug);
  const summary = product
    ? summarizeProductPrice(catalog, product.slug, now)
    : null;
  if (!product || !summary) notFound();

  const name = localizeText(locale, product.nameEn, product.nameAr);
  const altName = locale === "ar" ? product.nameEn : product.nameAr;
  const category = product.categorySlug
    ? getCategory(catalog, product.categorySlug)
    : null;
  const categoryName = category
    ? localizeText(locale, category.nameEn, category.nameAr)
    : null;
  const description =
    (locale === "ar" ? product.descriptionAr : product.descriptionEn) ??
    t("productDescription", { product: name });

  const activeOffers = getActiveOffersForProduct(catalog, product.slug, now);
  const prices = getPricesForProduct(catalog, product.slug);

  interface ComparisonRow {
    key: string;
    storeSlug: string;
    branchId: string | null;
    isOffer: boolean;
    price: number;
    regularPrice: number | null;
    discountPercent: number | null;
    offerId: string | null;
    validTo: string | null;
    updatedAt: string;
    verifiedAt: string | null;
  }

  const rows: ComparisonRow[] = [
    ...activeOffers.map((offer) => ({
      key: `offer-${offer.id}`,
      storeSlug: offer.storeSlug,
      branchId: offer.branchId,
      isOffer: true,
      price: offer.offerPrice,
      regularPrice: offer.regularPrice,
      discountPercent: offer.discountPercent,
      offerId: offer.id,
      validTo: offer.validTo,
      updatedAt: offer.updatedAt,
      verifiedAt: offer.verifiedAt,
    })),
    ...prices.map((price) => ({
      key: `price-${price.id}`,
      storeSlug: price.storeSlug,
      branchId: price.branchId,
      isOffer: false,
      price: price.price,
      regularPrice: null,
      discountPercent: null,
      offerId: null,
      validTo: null,
      updatedAt: price.updatedAt,
      verifiedAt: price.verifiedAt,
    })),
  ].sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    if (a.isOffer !== b.isOffer) return a.isOffer ? -1 : 1;
    return a.key.localeCompare(b.key);
  });

  const base = getSiteUrl();
  const productUrl = `${base}${seoLocalePath(locale, seoPaths.product(product.slug))}`;
  const image = absoluteAsset(product.imageUrl);

  const jsonLd = buildProductJsonLd({
    name,
    description,
    url: productUrl,
    sku: product.barcode ?? product.id,
    brand: product.brand,
    category: categoryName,
    image,
    offers: rows.flatMap((row) => {
      const store = getStore(catalog, row.storeSlug);
      if (!store) return [];
      return [
        {
          price: row.price,
          url: row.offerId
            ? `${base}${seoLocalePath(locale, seoPaths.offer(row.offerId))}`
            : productUrl,
          sellerName: localizeText(locale, store.nameEn, store.nameAr),
          sellerUrl: `${base}${seoLocalePath(locale, seoPaths.supermarket(store.slug))}`,
          isOffer: row.isOffer,
          validFrom: row.isOffer
            ? activeOffers.find((offer) => offer.id === row.offerId)?.validFrom
            : null,
          validUntil: row.isOffer ? row.validTo : null,
        },
      ];
    }),
  });

  const related = category
    ? getPricedProductsInCategory(catalog, category.slug, now)
        .filter((item) => item.product.slug !== product.slug)
        .slice(0, 6)
    : [];
  const offerEmirates = EMIRATE_ENTRIES.filter((entry) =>
    activeOffers.some((offer) =>
      offerAppliesToEmirate(catalog, offer, entry.emirate),
    ),
  );
  const bestOffer = summary.offerId
    ? (activeOffers.find((offer) => offer.id === summary.offerId) ?? null)
    : null;
  const bestOfferStore = bestOffer
    ? getStore(catalog, bestOffer.storeSlug)
    : null;
  const bestOfferBranch = bestOffer
    ? getBranchById(catalog, bestOffer.branchId)
    : null;

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-8">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
            ...(category && categoryName
              ? [{ name: categoryName, path: seoPaths.category(category.slug) }]
              : []),
            { name, path: seoPaths.product(product.slug) },
          ]}
        />
        <JsonLd data={jsonLd} />

        <header className="flex flex-col gap-3">
          {category && categoryName ? (
            <Link
              href={seoPaths.category(category.slug)}
              className="w-fit text-sm font-semibold text-primary hover:underline"
            >
              {categoryName}
            </Link>
          ) : null}
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {[
              altName,
              product.brand,
              formatQuantity(product.quantity, product.unit, locale),
              product.barcode ? `${t("barcode")}: ${product.barcode}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>

          <div className="mt-2 flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {t("bestPrice")}
              </span>
              <span className="flex flex-wrap items-baseline gap-2">
                <span className="text-3xl font-bold text-primary">
                  {formatAed(summary.lowestPrice, locale)}
                </span>
                {summary.isOffer && summary.regularPrice !== null ? (
                  <span className="text-base text-muted-foreground line-through">
                    {formatAed(summary.regularPrice, locale)}
                  </span>
                ) : null}
                {summary.discountPercent !== null &&
                summary.discountPercent > 0 ? (
                  <Badge variant="default">
                    {t("save", { percent: Math.round(summary.discountPercent) })}
                  </Badge>
                ) : null}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("storesCompared", { count: summary.storeCount })} ·{" "}
                {t("updated")}: {formatSeoDate(summary.lastUpdated, locale)}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {summary.offerId ? (
                <Button asChild>
                  <Link href={seoPaths.offer(summary.offerId)}>
                    {t("viewOffer")}
                  </Link>
                </Button>
              ) : null}
              <AddToCartButton
                productId={product.id}
                nameEn={product.nameEn}
                nameAr={product.nameAr}
                addLabel={tCart("add")}
                addedLabel={tCart("added")}
                addAriaLabel={tCart("addLabel", { name })}
                supermarketName={
                  bestOfferStore
                    ? localizeText(locale, bestOfferStore.nameEn, bestOfferStore.nameAr)
                    : undefined
                }
                branchName={
                  bestOfferBranch
                    ? localizeText(locale, bestOfferBranch.nameEn, bestOfferBranch.nameAr)
                    : undefined
                }
                price={summary.lowestPrice}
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

        {activeOffers.length > 0 ? (
          <section aria-labelledby="product-offers-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="product-offers-heading" className="text-2xl font-bold text-foreground">
                {t("activeOffersTitle")}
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
        ) : (
          <p className="text-sm text-muted-foreground">{t("noActiveOffers")}</p>
        )}

        <section aria-labelledby="price-comparison-heading" className="flex flex-col gap-2">
          <h2 id="price-comparison-heading" className="text-2xl font-bold text-foreground">
            {t("compareTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("compareSubtitle")}</p>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[760px] text-start text-sm">
              <thead className="bg-muted/60 text-xs tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("store")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("branch")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("price")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("validTo")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("lastUpdated")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("verification")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const store = getStore(catalog, row.storeSlug);
                  const branch = getBranchById(catalog, row.branchId);
                  if (!store) return null;
                  const storeName = localizeText(locale, store.nameEn, store.nameAr);
                  return (
                    <tr key={row.key} className="border-t border-border align-top">
                      <th scope="row" className="px-4 py-3 text-start font-medium">
                        <Link
                          href={seoPaths.supermarket(store.slug)}
                          className="text-foreground hover:text-primary hover:underline"
                        >
                          {storeName}
                        </Link>
                      </th>
                      <td className="px-4 py-3 text-muted-foreground">
                        {branch ? (
                          <Link
                            href={seoPaths.branch(store.slug, branch.slug)}
                            className="hover:text-primary hover:underline"
                          >
                            {localizeText(locale, branch.nameEn, branch.nameAr)}
                          </Link>
                        ) : (
                          t("chainWide")
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="flex flex-wrap items-baseline gap-2">
                            <span className="font-bold text-primary">
                              {formatAed(row.price, locale)}
                            </span>
                            {row.regularPrice !== null ? (
                              <span className="text-xs text-muted-foreground line-through">
                                {formatAed(row.regularPrice, locale)}
                              </span>
                            ) : null}
                          </span>
                          {row.isOffer ? (
                            <Badge variant="default" className="w-fit">
                              {t("activeBadge")}
                            </Badge>
                          ) : null}
                          {row.offerId ? (
                            <Link
                              href={seoPaths.offer(row.offerId)}
                              className="w-fit text-xs font-medium text-primary hover:underline"
                            >
                              {t("viewOffer")}
                            </Link>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.validTo ? formatSeoDate(row.validTo, locale) : "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatSeoDate(row.updatedAt, locale)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.verifiedAt
                          ? `${t("verified")}: ${formatSeoDate(row.verifiedAt, locale)}`
                          : t("notVerified")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="product-details-heading" className="flex flex-col gap-4">
          <h2 id="product-details-heading" className="text-2xl font-bold text-foreground">
            {t("productDetails")}
          </h2>
          <dl className="grid gap-4 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {product.brand ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("brand")}</dt>
                <dd className="font-medium text-foreground">{product.brand}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs text-muted-foreground">{t("size")}</dt>
              <dd className="font-medium text-foreground">
                {formatQuantity(product.quantity, product.unit, locale)}
              </dd>
            </div>
            {product.barcode ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("barcode")}</dt>
                <dd className="font-medium text-foreground" dir="ltr">
                  {product.barcode}
                </dd>
              </div>
            ) : null}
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
                {formatSeoDate(product.updatedAt, locale)}
              </dd>
            </div>
          </dl>
        </section>

        {offerEmirates.length > 0 ? (
          <nav aria-label={t("emiratesNav")} className="flex flex-wrap gap-2">
            {offerEmirates.map((entry) => {
              const label = emirateLabel(entry.emirate, locale) ?? entry.emirate;
              return (
                <Link
                  key={entry.slug}
                  href={seoPaths.emirateOffers(entry.slug)}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                >
                  {t("emirateOffersLink", { emirate: label })}
                </Link>
              );
            })}
          </nav>
        ) : null}

        {related.length > 0 && category && categoryName ? (
          <section aria-labelledby="related-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="related-heading" className="text-2xl font-bold text-foreground">
                {t("relatedTitle", { category: categoryName })}
              </h2>
              <Link
                href={seoPaths.category(category.slug)}
                className="text-sm font-medium text-primary hover:underline"
              >
                {t("viewCategory")}
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map(({ product: relatedProduct, summary: relatedSummary }) => (
                <ProductCardSeo
                  key={relatedProduct.slug}
                  product={relatedProduct}
                  summary={relatedSummary}
                />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </section>
  );
}
