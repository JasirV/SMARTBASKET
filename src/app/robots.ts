import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        ...routing.locales.flatMap((locale) => [
          `/${locale}/admin`,
          `/${locale}/search`,
          `/${locale}/cart`,
        ]),
      ],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
