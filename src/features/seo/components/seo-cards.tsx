import { ArrowRight, FileText, MapPin, Store } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { emirateLabel } from "@/lib/emirates";
import { discountPercent, formatAed } from "@/lib/format";
import { formatQuantity } from "@/lib/product-units";
import type { ReactNode } from "react";
import type {
  SeoBranch,
  SeoCatalog,
  SeoCategory,
  SeoFlyer,
  SeoOffer,
  SeoProduct,
  SeoStore,
} from "../types";
import {
  getActiveOffersForFlyer,
  getBranchById,
  getProductBySlug,
  getStore,
  getStoreSummary,
  isFlyerActive,
  localizeText,
  type ProductPriceSummary,
} from "../lib/catalog-query";
import { formatSeoDate } from "../lib/dates";
import { seoPaths } from "../lib/urls";

const cardClass =
  "flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-4";
const linkClass =
  "rounded-sm text-sm font-medium text-primary transition-colors hover:text-primary/80 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none";

/** Sample-data notice used on every SEO page. */
export async function SeoNotice({ children }: { children?: ReactNode }) {
  const t = await getTranslations("Seo");
  return (
    <p className="rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed text-muted-foreground">
      {t("sampleNotice")}
      {children ? <> {children}</> : null}
    </p>
  );
}

/** Price update and verification timestamps. Unverified rows are labelled. */
export async function PriceTimestamps({
  updatedAt,
  verifiedAt,
}: {
  updatedAt: string | null | undefined;
  verifiedAt: string | null | undefined;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  return (
    <span className="flex flex-col gap-0.5 text-xs text-muted-foreground">
      <span>
        {t("updated")}: {formatSeoDate(updatedAt, locale)}
      </span>
      <span>
        {verifiedAt
          ? `${t("verified")}: ${formatSeoDate(verifiedAt, locale)}`
          : t("notVerified")}
      </span>
    </span>
  );
}

/** Offer card that links to the offer, product, and store pages. */
export async function OfferCardSeo({
  catalog,
  offer,
}: {
  catalog: SeoCatalog;
  offer: SeoOffer;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  const product = getProductBySlug(catalog, offer.productSlug);
  const store = getStore(catalog, offer.storeSlug);
  if (!product || !store) return null;

  const branch = getBranchById(catalog, offer.branchId);
  const name = localizeText(locale, product.nameEn, product.nameAr);
  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const branchName = branch
    ? localizeText(locale, branch.nameEn, branch.nameAr)
    : null;
  const percent =
    offer.discountPercent ??
    (offer.regularPrice !== null
      ? discountPercent(offer.offerPrice, offer.regularPrice)
      : null);

  return (
    <article className={cardClass}>
      <div className="flex items-start justify-between gap-2">
        <Link
          href={seoPaths.supermarket(store.slug)}
          className="text-xs font-medium tracking-wide text-muted-foreground uppercase transition-colors hover:text-primary"
        >
          {storeName}
        </Link>
        {percent !== null && percent > 0 ? (
          <Badge variant="default">{t("save", { percent })}</Badge>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="text-base leading-snug font-semibold text-foreground">
          <Link
            href={seoPaths.product(product.slug)}
            className="rounded-sm transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            {name}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">
          {formatQuantity(product.quantity, product.unit, locale)}
        </p>
      </div>

      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-xl font-bold text-primary">
          {formatAed(offer.offerPrice, locale)}
        </span>
        {offer.regularPrice !== null ? (
          <span className="text-sm text-muted-foreground line-through">
            {formatAed(offer.regularPrice, locale)}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
        <span>
          {t("validTo")}: {formatSeoDate(offer.validTo, locale)}
        </span>
        {branchName ? (
          <span>
            {t("branch")}:{" "}
            {branch ? (
              <Link
                href={seoPaths.branch(store.slug, branch.slug)}
                className="underline underline-offset-2 hover:text-foreground"
              >
                {branchName}
              </Link>
            ) : (
              branchName
            )}
          </span>
        ) : (
          <span>{t("chainWide")}</span>
        )}
      </div>

      <div className="mt-auto pt-2">
        <Link href={seoPaths.offer(offer.id)} className={linkClass}>
          {t("viewOffer")}
        </Link>
      </div>
    </article>
  );
}

/** Product card with the lowest current price and store count. */
export async function ProductCardSeo({
  product,
  summary,
}: {
  catalog?: SeoCatalog;
  product: SeoProduct;
  summary: ProductPriceSummary;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  const name = localizeText(locale, product.nameEn, product.nameAr);

  return (
    <article className={cardClass}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {product.brand ?? t("products")}
        </p>
        {summary.isOffer &&
        summary.discountPercent !== null &&
        summary.discountPercent > 0 ? (
          <Badge variant="default">
            {t("save", { percent: Math.round(summary.discountPercent) })}
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="text-base leading-snug font-semibold text-foreground">
          <Link
            href={seoPaths.product(product.slug)}
            className="rounded-sm transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            {name}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">
          {formatQuantity(product.quantity, product.unit, locale)}
        </p>
      </div>

      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-lg font-bold text-primary">
          {formatAed(summary.lowestPrice, locale)}
        </span>
        {summary.isOffer && summary.regularPrice !== null ? (
          <span className="text-sm text-muted-foreground line-through">
            {formatAed(summary.regularPrice, locale)}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
        <span>{t("storesCompared", { count: summary.storeCount })}</span>
        <span>
          {t("updated")}: {formatSeoDate(summary.lastUpdated, locale)}
        </span>
      </div>

      <div className="mt-auto pt-1">
        <Link href={seoPaths.product(product.slug)} className={linkClass}>
          {t("viewProduct")}
        </Link>
      </div>
    </article>
  );
}

/** Category link card with its priced product count. */
export async function CategoryCardSeo({
  category,
  count,
}: {
  category: SeoCategory;
  count: number;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  const name = localizeText(locale, category.nameEn, category.nameAr);

  return (
    <Link
      href={seoPaths.category(category.slug)}
      className="group flex h-full flex-col gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
    >
      <span className="text-base font-semibold text-foreground group-hover:text-primary">
        {name}
      </span>
      <span className="text-xs text-muted-foreground">
        {t("productCount", { count })}
      </span>
      <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-primary">
        {t("viewCategory")}
        <ArrowRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
      </span>
    </Link>
  );
}

/** Supermarket card with branch and offer counts. */
export async function StoreCardSeo({
  catalog,
  store,
  now,
}: {
  catalog: SeoCatalog;
  store: SeoStore;
  now?: Date;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  const summary = getStoreSummary(catalog, store.slug, now);
  if (!summary) return null;
  const name = localizeText(locale, store.nameEn, store.nameAr);
  const description = localizeText(
    locale,
    store.descriptionEn,
    store.descriptionAr,
  );

  return (
    <article className={cardClass}>
      <span
        aria-hidden="true"
        className="inline-flex size-11 items-center justify-center rounded-lg bg-secondary text-primary"
      >
        <Store className="size-5" />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-base leading-snug font-semibold text-foreground">
          <Link
            href={seoPaths.supermarket(store.slug)}
            className="rounded-sm transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            {name}
          </Link>
        </h3>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <ul className="mt-auto flex flex-col gap-1 text-xs text-muted-foreground">
        <li>{t("branchCount", { count: summary.branches.length })}</li>
        <li>{t("offerCount", { count: summary.activeOffers.length })}</li>
      </ul>
      <Link href={seoPaths.supermarket(store.slug)} className={linkClass}>
        {t("viewStore")}
      </Link>
    </article>
  );
}

/** Branch card with emirate, address, and phone. */
export async function BranchCardSeo({
  catalog,
  branch,
}: {
  catalog: SeoCatalog;
  branch: SeoBranch;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  const store = getStore(catalog, branch.storeSlug);
  if (!store) return null;
  const branchName = localizeText(locale, branch.nameEn, branch.nameAr);
  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const emirate = emirateLabel(branch.emirate, locale);

  return (
    <article className={cardClass}>
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-10 items-center justify-center rounded-lg bg-muted text-primary"
        >
          <MapPin className="size-5" />
        </span>
        {emirate ? <Badge variant="outline">{emirate}</Badge> : null}
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {storeName}
        </p>
        <h3 className="text-base leading-snug font-semibold text-foreground">
          <Link
            href={seoPaths.branch(store.slug, branch.slug)}
            className="rounded-sm transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            {branchName}
          </Link>
        </h3>
        {branch.addressLine ? (
          <p className="text-sm text-muted-foreground">{branch.addressLine}</p>
        ) : branch.area ? (
          <p className="text-sm text-muted-foreground">{branch.area}</p>
        ) : null}
      </div>
      {branch.phone ? (
        <p className="text-xs text-muted-foreground" dir="ltr">
          {branch.phone}
        </p>
      ) : null}
      <Link
        href={seoPaths.branch(store.slug, branch.slug)}
        className={`mt-auto ${linkClass}`}
      >
        {t("viewBranch")}
      </Link>
    </article>
  );
}

/** Flyer card. Expired flyers are shown only when showExpired is set. */
export async function FlyerCardSeo({
  catalog,
  flyer,
  now,
  showExpired = false,
}: {
  catalog: SeoCatalog;
  flyer: SeoFlyer;
  now?: Date;
  showExpired?: boolean;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  const active = isFlyerActive(flyer, now ?? new Date());
  if (!active && !showExpired) return null;
  const store = getStore(catalog, flyer.storeSlug);
  if (!store) return null;

  const title = localizeText(locale, flyer.titleEn, flyer.titleAr);
  const storeName = localizeText(locale, store.nameEn, store.nameAr);
  const offerCount =
    flyer.status === "published"
      ? getActiveOffersForFlyer(catalog, flyer.id, now).length
      : 0;

  return (
    <article className={cardClass}>
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-10 items-center justify-center rounded-lg bg-secondary text-primary"
        >
          <FileText className="size-5" />
        </span>
        <Badge variant={active ? "default" : "outline"}>
          {active ? t("activeBadge") : t("expiredBadge")}
        </Badge>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {storeName}
        </p>
        <h3 className="text-base leading-snug font-semibold text-foreground">
          <Link
            href={seoPaths.flyer(flyer.id)}
            className="rounded-sm transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            {title}
          </Link>
        </h3>
      </div>
      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
        <span>{t("flyerPages", { count: flyer.pages.length })}</span>
        <span>
          {t("validTo")}: {formatSeoDate(flyer.validTo, locale)}
        </span>
        {active && offerCount > 0 ? (
          <span>{t("offerCount", { count: offerCount })}</span>
        ) : null}
      </div>
      <Link href={seoPaths.flyer(flyer.id)} className={`mt-auto ${linkClass}`}>
        {t("viewFlyer")}
      </Link>
    </article>
  );
}

/** Emirate filter pills for the offer listing pages. */
export async function EmiratePills({
  emirates,
  currentSlug,
}: {
  emirates: Array<{ slug: string; emirate: string }>;
  currentSlug: string | null;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");

  return (
    <nav aria-label={t("emiratesNav")} className="flex flex-wrap gap-2">
      <Link
        href={seoPaths.offers()}
        aria-current={currentSlug === null ? "page" : undefined}
        className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
          currentSlug === null
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent"
        }`}
      >
        {t("allEmirates")}
      </Link>
      {emirates.map((item) => (
        <Link
          key={item.slug}
          href={seoPaths.emirateOffers(item.slug)}
          aria-current={currentSlug === item.slug ? "page" : undefined}
          className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
            currentSlug === item.slug
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent"
          }`}
        >
          {emirateLabel(item.emirate, locale) ?? item.emirate}
        </Link>
      ))}
    </nav>
  );
}

