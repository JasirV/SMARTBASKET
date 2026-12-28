import { routing } from "@/i18n/routing";
import { getSiteUrl } from "./site";

/** Returns a locale-prefixed path, for example localePath("ar", "login") -> "/ar/login". */
export function localePath(locale: string, path = ""): string {
  const clean = path.replace(/^\/+/, "");
  return clean ? `/${locale}/${clean}` : `/${locale}`;
}

/** Builds absolute hreflang alternates for a path that is the same in every locale. */
export function buildLanguageAlternates(path = ""): Record<string, string> {
  const base = getSiteUrl();
  const alternates: Record<string, string> = {};

  for (const locale of routing.locales) {
    alternates[locale] = `${base}${localePath(locale, path)}`;
  }

  alternates["x-default"] = `${base}${localePath(routing.defaultLocale, path)}`;
  return alternates;
}

/** Builds absolute JSON-LD structured data for the website and organization. */
export function buildHomeJsonLd(
  locale: string,
  input: { name: string; description: string },
) {
  const base = getSiteUrl();
  const homeUrl = `${base}${localePath(locale)}`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        name: input.name,
        url: homeUrl,
        description: input.description,
        inLanguage: locale,
        publisher: { "@id": `${base}/#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${base}/#organization`,
        name: input.name,
        url: base,
        areaServed: {
          "@type": "Country",
          name: "United Arab Emirates",
        },
      },
    ],
  };
}
