import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { SearchContent } from "@/features/search/components/search-content";
import { buildLanguageAlternates } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site";

interface SearchPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: Pick<SearchPageProps, "params">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Search" });
  const canonical = `${getSiteUrl()}/${locale}/search`;

  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: {
      canonical,
      languages: buildLanguageAlternates("search"),
    },
    robots: { index: false, follow: true },
  };
}

function SearchFallback() {
  return (
    <section className="py-14 sm:py-18" aria-busy="true" aria-live="polite">
      <Container className="flex max-w-3xl flex-col gap-4">
        <div className="h-7 w-32 rounded-full bg-muted" />
        <div className="h-10 w-2/3 rounded-md bg-muted" />
        <div className="h-5 w-full rounded-md bg-muted" />
        <div className="h-12 w-full rounded-md bg-muted" />
        <div className="h-44 w-full rounded-xl bg-muted" />
      </Container>
    </section>
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense fallback={<SearchFallback />}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
