import { getSiteUrl } from "../../../lib/site";
import { seoLocalePath } from "./urls";

/**
 * JSON-LD structured data builders for the SEO pages.
 * Every builder returns a plain object that the JsonLd component serializes.
 */

export function buildOrganizationJsonLd(input: {
  name: string;
  url?: string;
  logoUrl?: string;
}): Record<string, unknown> {
  const base = getSiteUrl();
  const url = input.url ?? base;
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${base}/#organization`,
    name: input.name,
    url,
    areaServed: {
      "@type": "Country",
      name: "United Arab Emirates",
    },
  };
  if (input.logoUrl) {
    node.logo = {
      "@type": "ImageObject",
      url: input.logoUrl,
    };
  }
  return node;
}

export interface BreadcrumbItemInput {
  name: string;
  /** Site-relative path without a locale prefix. Empty string is the locale home page. */
  path: string;
}

export function buildBreadcrumbJsonLd(
  locale: string,
  items: BreadcrumbItemInput[],
): Record<string, unknown> {
  const base = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${base}${seoLocalePath(locale, item.path)}`,
    })),
  };
}

export interface ProductOfferJsonLdInput {
  price: number;
  /** Public URL of the offer page, or the product page for a regular price. */
  url: string;
  sellerName: string;
  sellerUrl: string;
  isOffer: boolean;
  validFrom?: string | null;
  validUntil?: string | null;
}

export interface ProductJsonLdInput {
  name: string;
  description: string;
  url: string;
  sku?: string | null;
  brand?: string | null;
  category?: string | null;
  image?: string | null;
  offers: ProductOfferJsonLdInput[];
}

function buildOfferNode(offer: ProductOfferJsonLdInput): Record<string, unknown> {
  const node: Record<string, unknown> = {
    "@type": "Offer",
    price: offer.price.toFixed(2),
    priceCurrency: "AED",
    availability: "https://schema.org/InStock",
    url: offer.url,
    seller: {
      "@type": "Organization",
      name: offer.sellerName,
      url: offer.sellerUrl,
    },
  };
  if (offer.isOffer) {
    if (offer.validFrom) node.validFrom = offer.validFrom;
    if (offer.validUntil) node.priceValidUntil = offer.validUntil;
  }
  return node;
}

/** Product structured data with its store offers and active offer validity. */
export function buildProductJsonLd(
  input: ProductJsonLdInput,
): Record<string, unknown> {
  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description,
    url: input.url,
    offers: input.offers.map(buildOfferNode),
  };
  if (input.sku) product.sku = input.sku;
  if (input.brand) product.brand = { "@type": "Brand", name: input.brand };
  if (input.category) product.category = input.category;
  if (input.image) product.image = [input.image];
  return product;
}

export interface OfferPageJsonLdInput {
  product: {
    name: string;
    description: string;
    url: string;
    sku?: string | null;
    brand?: string | null;
    category?: string | null;
    image?: string | null;
  };
  offer: {
    name: string;
    description: string;
    url: string;
    price: number;
    validFrom: string;
    validTo: string;
    sellerName: string;
    sellerUrl: string;
  };
}

/** Product plus a single active Offer node for an offer page. */
export function buildOfferPageJsonLd(
  input: OfferPageJsonLdInput,
): Record<string, unknown> {
  const productId = `${input.product.url}#product`;
  const productNode: Record<string, unknown> = {
    "@type": "Product",
    "@id": productId,
    name: input.product.name,
    description: input.product.description,
    url: input.product.url,
  };
  if (input.product.sku) productNode.sku = input.product.sku;
  if (input.product.brand) {
    productNode.brand = { "@type": "Brand", name: input.product.brand };
  }
  if (input.product.category) productNode.category = input.product.category;
  if (input.product.image) productNode.image = [input.product.image];

  const offerNode: Record<string, unknown> = {
    "@type": "Offer",
    "@id": `${input.offer.url}#offer`,
    name: input.offer.name,
    description: input.offer.description,
    url: input.offer.url,
    price: input.offer.price.toFixed(2),
    priceCurrency: "AED",
    availability: "https://schema.org/InStock",
    validFrom: input.offer.validFrom,
    priceValidUntil: input.offer.validTo,
    seller: {
      "@type": "Organization",
      name: input.offer.sellerName,
      url: input.offer.sellerUrl,
    },
    itemOffered: { "@id": productId },
  };

  return {
    "@context": "https://schema.org",
    "@graph": [productNode, offerNode],
  };
}

export interface GroceryStoreJsonLdInput {
  name: string;
  description?: string | null;
  url: string;
  telephone?: string | null;
  address?: {
    streetAddress?: string | null;
    addressLocality?: string | null;
    addressRegion?: string | null;
  };
  geo?: { latitude: number; longitude: number } | null;
  openingHours?: string | null;
  parent?: { name: string; url: string } | null;
  image?: string | null;
}

/** GroceryStore structured data for a branch page. */
export function buildGroceryStoreJsonLd(
  input: GroceryStoreJsonLdInput,
): Record<string, unknown> {
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "GroceryStore",
    "@id": `${input.url}#store`,
    name: input.name,
    url: input.url,
  };
  if (input.description) node.description = input.description;
  if (input.image) node.image = [input.image];
  if (input.telephone) node.telephone = input.telephone;

  const address: Record<string, unknown> = {
    "@type": "PostalAddress",
    addressCountry: "AE",
  };
  if (input.address?.streetAddress) {
    address.streetAddress = input.address.streetAddress;
  }
  if (input.address?.addressLocality) {
    address.addressLocality = input.address.addressLocality;
  }
  if (input.address?.addressRegion) {
    address.addressRegion = input.address.addressRegion;
  }
  if (Object.keys(address).length > 2) node.address = address;

  if (input.geo) {
    node.geo = {
      "@type": "GeoCoordinates",
      latitude: input.geo.latitude,
      longitude: input.geo.longitude,
    };
  }
  if (input.openingHours) node.openingHours = input.openingHours;
  if (input.parent) {
    node.parentOrganization = {
      "@type": "Organization",
      name: input.parent.name,
      url: input.parent.url,
    };
  }
  return node;
}

/** Organization structured data for a supermarket chain page. */
export function buildSupermarketJsonLd(input: {
  name: string;
  description?: string | null;
  url: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
}): Record<string, unknown> {
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${input.url}#organization`,
    name: input.name,
    url: input.url,
    areaServed: {
      "@type": "Country",
      name: "United Arab Emirates",
    },
  };
  if (input.description) node.description = input.description;
  if (input.logoUrl) {
    node.logo = { "@type": "ImageObject", url: input.logoUrl };
  }
  if (input.websiteUrl) node.sameAs = [input.websiteUrl];
  return node;
}

export interface ItemListEntry {
  name: string;
  url: string;
}

/** Ordered ItemList structured data for listing pages. */
export function buildItemListJsonLd(input: {
  name: string;
  url: string;
  items: ItemListEntry[];
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: input.name,
    url: input.url,
    numberOfItems: input.items.length,
    itemListElement: input.items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: item.url,
    })),
  };
}

/** CollectionPage structured data for landing and listing pages. */
export function buildCollectionPageJsonLd(input: {
  name: string;
  description: string;
  url: string;
  locale: string;
  items?: ItemListEntry[];
}): Record<string, unknown> {
  const base = getSiteUrl();
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${input.url}#webpage`,
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: input.locale,
    isPartOf: { "@type": "WebSite", "@id": `${base}/#website`, url: base },
  };
  if (input.items && input.items.length > 0) {
    node.mainEntity = {
      "@type": "ItemList",
      numberOfItems: input.items.length,
      itemListElement: input.items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: item.url,
      })),
    };
  }
  return node;
}
