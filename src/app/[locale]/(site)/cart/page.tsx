import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buildLanguageAlternates } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site";
import { Suspense } from "react";
import { CartPage } from "@/features/cart/components/cart-page";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Cart" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: `${getSiteUrl()}/${locale}/cart`,
      languages: buildLanguageAlternates("cart"),
    },
    robots: { index: false, follow: true },
  };
}

export default function CartRoute() {
  return (
    <Suspense>
      <CartPage />
    </Suspense>
  );
}
