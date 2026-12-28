import type { Metadata } from "next";
import { getSiteUrl } from "../../../lib/site";
import { SEO_LOCALES, seoLocalePath } from "./urls";

export interface SeoImageInput {
  url: string;
  width?: number;
  height?: number;
  alt: string;
}

export const DEFAULT_SEO_IMAGE: SeoImageInput = {
  url: "/og/smartbasket-uae.png",
  width: 1200,
  height: 630,
  alt: "SmartBasket UAE - grocery deals and supermarket price comparison",
};

export interface SeoMetadataInput {
  locale: string;
  siteName: string;
  title: string;
  description: string;
  /** Site-relative path without a locale prefix. Empty string is the home page. */
  path: string;
  type?: "website" | "article" | "profile";
  index?: boolean;
  follow?: boolean;
  keywords?: string[];
  images?: SeoImageInput[];
  modifiedTime?: string;
}

/** Canonical URL and hreflang alternates for a locale-prefixed path. */
export function buildSeoAlternates(
  locale: string,
  path = "",
): { canonical: string; languages: Record<string, string> } {
  const base = getSiteUrl();
  const canonical = `${base}${seoLocalePath(locale, path)}`;
  const languages: Record<string, string> = {};
  for (const item of SEO_LOCALES) {
    languages[item] = `${base}${seoLocalePath(item, path)}`;
  }
  languages["x-default"] = `${base}${seoLocalePath(SEO_LOCALES[0], path)}`;
  return { canonical, languages };
}

/** Builds page metadata with canonical, hreflang, Open Graph, Twitter, and robots. */
export function buildSeoMetadata(input: SeoMetadataInput): Metadata {
  const base = getSiteUrl();
  const { canonical, languages } = buildSeoAlternates(input.locale, input.path);
  const sources = input.images?.length ? input.images : [DEFAULT_SEO_IMAGE];
  const images = sources.map((image) => ({
    url: /^https?:\/\//.test(image.url)
      ? image.url
      : `${base}${image.url.startsWith("/") ? image.url : `/${image.url}`}`,
    width: image.width ?? 1200,
    height: image.height ?? 630,
    alt: image.alt,
  }));
  const socialTitle = `${input.title} | ${input.siteName}`;
  const keywords = input.keywords
    ?.map((keyword) => keyword.trim())
    .filter(Boolean);

  return {
    title: input.title,
    description: input.description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: { canonical, languages },
    openGraph: {
      type: input.type ?? "website",
      siteName: input.siteName,
      title: socialTitle,
      description: input.description,
      url: canonical,
      locale: input.locale === "ar" ? "ar_AE" : "en_AE",
      alternateLocale: input.locale === "ar" ? ["en_AE"] : ["ar_AE"],
      images,
      ...(input.modifiedTime ? { modifiedTime: input.modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: input.description,
      images: images.map((image) => image.url),
    },
    robots: {
      index: input.index ?? true,
      follow: input.follow ?? true,
    },
  };
}
