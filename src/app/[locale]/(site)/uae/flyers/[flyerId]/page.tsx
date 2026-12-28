import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { FileText } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import { OfferCardSeo, SeoNotice } from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getActiveOffersForFlyer,
  getFlyerById,
  getProductBySlug,
  getStore,
  isFlyerActive,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import { formatSeoDate } from "@/features/seo/lib/dates";
import { buildCollectionPageJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import { seoLocalePath, seoPaths } from "@/features/seo/lib/urls";

export const instant = false;

interface FlyerPageProps {
  params: Promise<{ locale: string; flyerId: string }>;
}

function isExpiredFlyer(validTo: string, now: Date): boolean {
  const time = Date.parse(validTo);
  return Number.isFinite(time) && time < now.getTime();
}

export async function generateMetadata({
  params,
}: FlyerPageProps): Promise<Metadata> {
  const { locale, flyerId } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const { catalog } = await getSeoCatalog();
  const now = new Date();
  const flyer = getFlyerById(catalog, flyerId);
  const store = flyer ? getStore(catalog, flyer.storeSlug) : null;

  if (!flyer || !store || flyer.status !== "published") {
    return { title: t("flyers"), robots: { index: false, follow: true } };
  }

  const title = localizeText(locale, flyer.titleEn, flyer.titleAr);
  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const active = isFlyerActive(flyer, now);
  const expired = !active && isExpiredFlyer(flyer.validTo, now);
  if (!active && !expired) {
    return { title, robots: { index: false, follow: true } };
  }

  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: active
      ? t("flyerTitle", { flyer: title, store: storeName })
      : t("expiredFlyerTitle", { flyer: title }),
    description: active
      ? t("flyerDescription", { flyer: title, store: storeName })
      : t("expiredFlyerBody"),
    path: seoPaths.flyer(flyer.id),
    index: active,
    modifiedTime: flyer.updatedAt,
  });
}

export default async function FlyerPage({ params }: FlyerPageProps) {
  const { locale, flyerId } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();

  const flyer = getFlyerById(catalog, flyerId);
  const store = flyer ? getStore(catalog, flyer.storeSlug) : null;
  if (!flyer || !store || flyer.status !== "published") notFound();

  const active = isFlyerActive(flyer, now);
  const expired = !active && isExpiredFlyer(flyer.validTo, now);
  if (!active && !expired) notFound();

  const title = localizeText(locale, flyer.titleEn, flyer.titleAr);
  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const description = localizeText(locale, flyer.descriptionEn, flyer.descriptionAr);
  const from = formatSeoDate(flyer.validFrom, locale);
  const to = formatSeoDate(flyer.validTo, locale);
  const offers = active ? getActiveOffersForFlyer(catalog, flyer.id, now) : [];

  const base = getSiteUrl();
  const collection = active
    ? buildCollectionPageJsonLd({
        name: t("flyerTitle", { flyer: title, store: storeName }),
        description: t("flyerDescription", { flyer: title, store: storeName }),
        url: `${base}${seoLocalePath(locale, seoPaths.flyer(flyer.id))}`,
        locale,
        items: offers.flatMap((offer) => {
          const product = getProductBySlug(catalog, offer.productSlug);
          if (!product) return [];
          return [
            {
              name: localizeText(locale, product.nameEn, product.nameAr),
              url: `${base}${seoLocalePath(locale, seoPaths.offer(offer.id))}`,
            },
          ];
        }),
      })
    : null;

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-8">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
            { name: storeName, path: seoPaths.supermarket(store.slug) },
            { name: title, path: seoPaths.flyer(flyer.id) },
          ]}
        />
        {collection ? <JsonLd data={collection} /> : null}

        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={seoPaths.supermarket(store.slug)}
              className="text-sm font-semibold text-primary hover:underline"
            >
              {storeName}
            </Link>
            <Badge variant={active ? "default" : "outline"}>
              {active ? t("activeBadge") : t("expiredBadge")}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">{title}</h1>
          {description ? (
            <p className="max-w-2xl text-muted-foreground">{description}</p>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {t("validRange", { from, to })} ·{" "}
            {t("flyerPages", { count: flyer.pages.length })}
          </p>
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        {!active ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-foreground">
              {t("expiredNotice")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("expiredFlyerBody")}</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href={seoPaths.offers()}>{t("backToOffers")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={seoPaths.supermarket(store.slug)}>
                  {t("viewStore")}
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <section aria-labelledby="flyer-offers-heading" className="flex flex-col gap-4">
              <h2 id="flyer-offers-heading" className="text-2xl font-bold text-foreground">
                {t("flyerOffersTitle")}
              </h2>
              {offers.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {offers.map((offer) => (
                    <OfferCardSeo key={offer.id} catalog={catalog} offer={offer} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t("noFlyerOffers")}</p>
              )}
            </section>

            <section aria-labelledby="flyer-pages-heading" className="flex flex-col gap-4">
              <h2 id="flyer-pages-heading" className="text-2xl font-bold text-foreground">
                {t("flyerPages", { count: flyer.pages.length })}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {flyer.pages.map((page) => (
                  <figure
                    key={page.pageNumber}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3"
                  >
                    {page.imageUrl ? (
                      // External admin-provided image URLs: plain img keeps any host allowed.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={page.imageUrl}
                        alt={`${title} - ${page.pageNumber}`}
                        width={page.widthPx ?? 1200}
                        height={page.heightPx ?? 1700}
                        loading="lazy"
                        decoding="async"
                        className="h-auto w-full rounded-lg border border-border"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-lg border border-border bg-secondary/60 text-primary"
                      >
                        <FileText className="size-10" />
                      </div>
                    )}
                    <figcaption className="text-center text-xs text-muted-foreground">
                      {t("pageNumber", { number: page.pageNumber })}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          </>
        )}
      </Container>
    </section>
  );
}
