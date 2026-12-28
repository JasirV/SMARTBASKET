import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/container";
import { buildLanguageAlternates } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site";
import { loadPublicBranches } from "@/features/indoor/data/store-directory";
import { StoresExplorer } from "@/features/indoor/components/stores-explorer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Stores" });
  const canonical = `${getSiteUrl()}/${locale}/stores`;
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: {
      canonical,
      languages: buildLanguageAlternates("stores"),
    },
    robots: { index: false, follow: true },
  };
}

function StoresFallback() {
  return (
    <section className="py-10 sm:py-14" aria-busy="true">
      <Container className="flex flex-col gap-4">
        <div className="h-5 w-36 rounded-full bg-muted" />
        <div className="h-9 w-2/3 rounded-md bg-muted" />
        <div className="h-5 w-full rounded-md bg-muted" />
        <div className="h-[420px] w-full rounded-xl bg-muted" />
      </Container>
    </section>
  );
}

async function StoresContent({ locale }: { locale: string }) {
  await connection();
  const t = await getTranslations({ locale, namespace: "Stores" });
  const { items, demo } = await loadPublicBranches();

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-primary">{t("eyebrow")}</p>
          <h1 className="text-3xl font-bold text-foreground">{t("title")}</h1>
          <p className="max-w-2xl text-muted-foreground">{t("subtitle")}</p>
        </div>
        <StoresExplorer initialBranches={items} demo={demo} />
      </Container>
    </section>
  );
}

export default async function StoresPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <Suspense fallback={<StoresFallback />}>
      <StoresContent locale={locale} />
    </Suspense>
  );
}
