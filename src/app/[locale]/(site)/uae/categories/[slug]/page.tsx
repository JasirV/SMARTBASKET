import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { Link } from "@/i18n/navigation";
import { getSiteUrl } from "@/lib/site";
import { Breadcrumbs } from "@/features/seo/components/breadcrumbs";
import { JsonLd } from "@/features/seo/components/json-ld";
import {
  CategoryCardSeo,
  ProductCardSeo,
  SeoNotice,
} from "@/features/seo/components/seo-cards";
import { getSeoCatalog } from "@/features/seo/data/seo-catalog";
import {
  getCategoriesWithProducts,
  getCategory,
  getPricedProductsInCategory,
  latestIso,
  localizeText,
} from "@/features/seo/lib/catalog-query";
import { buildCollectionPageJsonLd } from "@/features/seo/lib/jsonld";
import { buildSeoMetadata } from "@/features/seo/lib/metadata";
import { seoLocalePath, seoPaths } from "@/features/seo/lib/urls";

export const instant = false;

interface CategoryPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const tMeta = await getTranslations({ locale, namespace: "Metadata" });
  const { catalog } = await getSeoCatalog();
  const now = new Date();
  const category = getCategory(catalog, slug);
  const products = category
    ? getPricedProductsInCategory(catalog, category.slug, now)
    : [];

  if (!category || products.length === 0) {
    return { title: t("categories"), robots: { index: false, follow: true } };
  }

  const name = localizeText(locale, category.nameEn, category.nameAr);
  return buildSeoMetadata({
    locale,
    siteName: tMeta("siteName"),
    title: t("categoryTitle", { category: name }),
    description: t("categoryDescription", { category: name }),
    path: seoPaths.category(category.slug),
    keywords: [
      name,
      `${name} prices UAE`,
      `${name} offers UAE`,
      "UAE grocery prices",
    ],
    modifiedTime:
      latestIso(
        products.flatMap(({ product, summary }) => [
          product.updatedAt,
          summary.lastUpdated,
        ]),
      ) ?? undefined,
  });
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { locale, slug } = await params;
  await connection();
  const t = await getTranslations({ locale, namespace: "Seo" });
  const { catalog, demo } = await getSeoCatalog();
  const now = new Date();

  const category = getCategory(catalog, slug);
  if (!category) notFound();
  const products = getPricedProductsInCategory(catalog, category.slug, now);
  if (products.length === 0) notFound();

  const name = localizeText(locale, category.nameEn, category.nameAr);
  const base = getSiteUrl();
  const collection = buildCollectionPageJsonLd({
    name: t("categoryTitle", { category: name }),
    description: t("categoryDescription", { category: name }),
    url: `${base}${seoLocalePath(locale, seoPaths.category(category.slug))}`,
    locale,
    items: products.map(({ product }) => ({
      name: localizeText(locale, product.nameEn, product.nameAr),
      url: `${base}${seoLocalePath(locale, seoPaths.product(product.slug))}`,
    })),
  });

  const otherCategories = getCategoriesWithProducts(catalog, now).filter(
    ({ category: item }) => item.slug !== category.slug,
  );

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-8">
        <Breadcrumbs
          items={[
            { name: t("home"), path: "" },
            { name: t("uae"), path: seoPaths.uae() },
            { name, path: seoPaths.category(category.slug) },
          ]}
        />
        <JsonLd data={collection} />

        <header className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-primary">{t("categories")}</p>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
            {t("categoryTitle", { category: name })}
          </h1>
          <p className="max-w-2xl text-muted-foreground">
            {t("categoryDescription", { category: name })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("categoryCount", { count: products.length })}
          </p>
          {demo ? <div className="mt-2 max-w-2xl"><SeoNotice /></div> : null}
        </header>

        <section aria-labelledby="category-products-heading" className="flex flex-col gap-4">
          <h2 id="category-products-heading" className="text-2xl font-bold text-foreground">
            {t("categoryProductsTitle", { category: name })}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map(({ product, summary }) => (
              <ProductCardSeo
                key={product.slug}
                product={product}
                summary={summary}
              />
            ))}
          </div>
        </section>

        <nav className="flex flex-wrap gap-3 text-sm font-medium">
          <Link href={seoPaths.offers()} className="text-primary hover:underline">
            {t("offersLink")}
          </Link>
          <Link href={seoPaths.uae()} className="text-primary hover:underline">
            {t("browseStores")}
          </Link>
        </nav>

        {otherCategories.length > 0 ? (
          <section aria-labelledby="other-categories-heading" className="flex flex-col gap-4">
            <h2 id="other-categories-heading" className="text-2xl font-bold text-foreground">
              {t("otherCategories")}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {otherCategories.map(({ category: item, products: itemProducts }) => (
                <CategoryCardSeo
                  key={item.slug}
                  category={item}
                  count={itemProducts.length}
                />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </section>
  );
}
