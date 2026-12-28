import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Store } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { Link } from "@/i18n/navigation";
import { buildLanguageAlternates } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site";
import { loadPublicBranchMap } from "@/features/indoor/data/store-directory";
import { IndoorRouteViewer } from "@/features/indoor/components/indoor-route-viewer";

// Branch IDs come from the database, so this route renders per request.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; branchId: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Indoor" });
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: {
      canonical: `${getSiteUrl()}/${locale}/stores`,
      languages: buildLanguageAlternates("stores"),
    },
    robots: { index: false, follow: true },
  };
}

function StoreMapFallback() {
  return (
    <section className="py-10 sm:py-14" aria-busy="true">
      <Container className="flex flex-col gap-4">
        <div className="h-5 w-36 rounded-full bg-muted" />
        <div className="h-9 w-1/2 rounded-md bg-muted" />
        <div className="h-[420px] w-full rounded-xl bg-muted" />
      </Container>
    </section>
  );
}

async function StoreMapContent({
  locale,
  branchId,
}: {
  locale: string;
  branchId: string;
}) {
  await connection();
  const t = await getTranslations({ locale, namespace: "Indoor" });
  const { branch, map, demo } = await loadPublicBranchMap(branchId);
  if (!branch) notFound();

  return (
    <section className="py-10 sm:py-14">
      <Container className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-primary">{t("eyebrow")}</p>
            <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
              {t("title")}
            </h2>
            <p className="max-w-2xl text-muted-foreground">{t("subtitle")}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/stores">
              <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
              {t("backToStores")}
            </Link>
          </Button>
        </div>

        {map ? (
          <IndoorRouteViewer branch={branch} mapData={map} demo={demo} />
        ) : (
          <EmptyState
            icon={Store}
            title={t("noMapTitle")}
            description={t("noMapBody")}
            action={
              <Button asChild>
                <Link href="/stores">{t("backToStores")}</Link>
              </Button>
            }
          />
        )}
      </Container>
    </section>
  );
}

export default async function StoreIndoorMapPage({
  params,
}: {
  params: Promise<{ locale: string; branchId: string }>;
}) {
  const { locale, branchId } = await params;
  return (
    <Suspense fallback={<StoreMapFallback />}>
      <StoreMapContent locale={locale} branchId={branchId} />
    </Suspense>
  );
}
