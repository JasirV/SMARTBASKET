import { test } from "node:test";
import assert from "node:assert/strict";

import { buildDemoSeoCatalog, DEMO_SEO_FLYER_IDS } from "../data/demo-seo";
import { formatSeoDate } from "./dates";
import {
  getActiveOffers,
  getActiveOffersForEmirate,
  getActiveFlyers,
  getCategoriesWithProducts,
  getCategoryDescendantSlugs,
  getEmirateSummaries,
  getOfferById,
  getOfferState,
  getPricedProductsInCategory,
  getStoreSummary,
  isFlyerActive,
  isOfferActive,
  isOfferExpired,
  offerAppliesToEmirate,
  summarizeProductPrice,
  localizeText,
} from "./catalog-query";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildGroceryStoreJsonLd,
  buildItemListJsonLd,
  buildOfferPageJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
} from "./jsonld";
import { buildSeoAlternates, buildSeoMetadata } from "./metadata";
import { buildSitemapEntries } from "./sitemap";
import { emirateFromSlug, emirateToSlug, seoLocalePath, seoPaths } from "./urls";

const NOW = new Date("2026-12-26T10:00:00.000Z");

test("emirate slugs map to database emirate names and back", () => {
  assert.equal(emirateFromSlug("dubai"), "Dubai");
  assert.equal(emirateFromSlug("abu-dhabi"), "Abu Dhabi");
  assert.equal(emirateFromSlug("umm-al-quwain"), "Umm Al Quwain");
  assert.equal(emirateFromSlug("unknown"), null);
  assert.equal(emirateToSlug("Ras Al Khaimah"), "ras-al-khaimah");
  assert.equal(emirateToSlug("dubai"), "dubai");
  assert.equal(emirateToSlug("Nowhere"), null);
});

test("SEO path builders create the required UAE URL structure", () => {
  assert.equal(seoPaths.uae(), "/uae");
  assert.equal(seoPaths.offers(), "/uae/offers");
  assert.equal(seoPaths.emirate("dubai"), "/uae/dubai");
  assert.equal(seoPaths.emirateOffers("abu-dhabi"), "/uae/abu-dhabi/offers");
  assert.equal(seoPaths.product("onion"), "/uae/products/onion");
  assert.equal(seoPaths.category("dairy"), "/uae/categories/dairy");
  assert.equal(seoPaths.supermarket("lulu"), "/uae/supermarkets/lulu");
  assert.equal(
    seoPaths.branch("lulu", "dubai-mall"),
    "/uae/supermarkets/lulu/branches/dubai-mall",
  );
  assert.equal(seoPaths.flyer("flyer-1"), "/uae/flyers/flyer-1");
  assert.equal(seoPaths.offer("offer-1"), "/uae/offers/offer-1");
  assert.equal(seoLocalePath("en", "/uae/offers"), "/en/uae/offers");
  assert.equal(seoLocalePath("ar", "/uae/products/onion"), "/ar/uae/products/onion");
  assert.equal(seoLocalePath("en", ""), "/en");
});

test("offer states separate active, expired, paused, and future offers", () => {
  const catalog = buildDemoSeoCatalog(NOW);
  const active = getActiveOffers(catalog, NOW);
  assert.equal(active.length, 6);

  const expired = getOfferById(catalog, "demo-offer-full-cream-milk-expired")!;
  assert.equal(getOfferState(catalog, expired, NOW), "expired");

  const paused = getOfferById(catalog, "demo-offer-brown-bread-paused")!;
  assert.equal(getOfferState(catalog, paused, NOW), "unavailable");

  const future = getOfferById(catalog, "demo-offer-drinking-water-future")!;
  assert.equal(getOfferState(catalog, future, NOW), "unavailable");

  for (const offer of active) {
    assert.equal(getOfferState(catalog, offer, NOW), "active");
    assert.ok(offer.discountPercent !== null && offer.discountPercent > 0);
  }
});

test("offer active rule also checks the linked flyer", () => {
  const catalog = buildDemoSeoCatalog(NOW);
  const activeOffer = getActiveOffers(catalog, NOW)[0];
  const expiredFlyer = catalog.flyers.find(
    (flyer) => flyer.id === DEMO_SEO_FLYER_IDS.freshExpired,
  )!;
  const draftFlyer = {
    ...catalog.flyers[0],
    id: "draft-flyer",
    status: "draft" as const,
    validTo: "2027-01-30T00:00:00.000Z",
  };

  assert.equal(isFlyerActive(expiredFlyer, NOW), false);
  assert.equal(isFlyerActive(catalog.flyers[0], NOW), true);
  assert.equal(isFlyerActive(draftFlyer, NOW), false);

  // Active window, but the linked flyer has expired.
  const linkedToExpired = { ...activeOffer, flyerId: expiredFlyer.id };
  assert.equal(isOfferActive(linkedToExpired, expiredFlyer, NOW), false);
  assert.equal(isOfferExpired(linkedToExpired, expiredFlyer, NOW), true);

  // Active window, but the linked flyer is a draft.
  const linkedToDraft = { ...activeOffer, flyerId: draftFlyer.id };
  assert.equal(isOfferActive(linkedToDraft, draftFlyer, NOW), false);
  assert.equal(isOfferExpired(linkedToDraft, draftFlyer, NOW), false);
});

test("emirate filters use branch offers and chain-wide store branches", () => {
  const catalog = buildDemoSeoCatalog(NOW);
  const summaries = getEmirateSummaries(catalog, NOW);
  assert.deepEqual(
    summaries.map((summary) => summary.slug),
    ["dubai", "abu-dhabi", "sharjah"],
  );
  for (const summary of summaries) {
    assert.ok(summary.branches.length > 0);
    assert.ok(summary.activeOffers.length > 0);
    assert.ok(summary.pricedProducts.length > 0);
  }

  const freshMilkOffer = getActiveOffers(catalog, NOW).find(
    (offer) => offer.productSlug === "demo-full-cream-milk-1l",
  )!;
  assert.equal(freshMilkOffer.storeSlug, "demo-fresh-market");
  assert.equal(freshMilkOffer.branchId, null);
  assert.equal(offerAppliesToEmirate(catalog, freshMilkOffer, "Dubai"), true);
  assert.equal(offerAppliesToEmirate(catalog, freshMilkOffer, "Sharjah"), true);
  // Demo Fresh Market has no Abu Dhabi branch in the demo catalog.
  assert.equal(offerAppliesToEmirate(catalog, freshMilkOffer, "Abu Dhabi"), false);
  assert.equal(
    getActiveOffersForEmirate(catalog, "Abu Dhabi", NOW).every(
      (offer) => offer.storeSlug === "demo-value-grocers",
    ),
    true,
  );

  const branchOffer = getOfferById(
    catalog,
    "demo-offer-demo-onions-1kg-demo-fresh-market-al-barsha-demo",
  )!;
  assert.equal(getOfferState(catalog, branchOffer, NOW), "active");
  assert.equal(offerAppliesToEmirate(catalog, branchOffer, "Dubai"), true);
  assert.equal(offerAppliesToEmirate(catalog, branchOffer, "Sharjah"), false);
});

test("price summaries pick the lowest current price and ignore inactive offers", () => {
  const catalog = buildDemoSeoCatalog(NOW);

  const milk = summarizeProductPrice(catalog, "demo-full-cream-milk-1l", NOW)!;
  assert.equal(milk.lowestPrice, 5.95);
  assert.equal(milk.isOffer, true);
  assert.equal(milk.regularPrice, 7.5);
  assert.equal(milk.storeCount, 2);
  assert.equal(milk.offerCount, 1);
  assert.equal(milk.lastUpdated, "2026-12-21T08:00:00.000Z");

  // Future water offer (1.75) must not lower the current price (2.25).
  const water = summarizeProductPrice(catalog, "demo-drinking-water-1-5l", NOW)!;
  assert.equal(water.lowestPrice, 2.25);
  assert.equal(water.isOffer, false);
  assert.equal(water.offerCount, 0);

  // Paused bread offer (4.25) must not lower the current price (5.00).
  const bread = summarizeProductPrice(catalog, "demo-brown-bread-600g", NOW)!;
  assert.equal(bread.lowestPrice, 5);
  assert.equal(bread.isOffer, false);

  assert.equal(summarizeProductPrice(catalog, "missing-product", NOW), null);
});

test("category lookups include child categories and priced products only", () => {
  const catalog = buildDemoSeoCatalog(NOW);
  const pantry = getCategoryDescendantSlugs(catalog, "pantry");
  assert.equal(pantry.has("pantry"), true);
  assert.equal(pantry.has("rice-pasta"), true);
  assert.equal(pantry.has("dairy"), false);

  const products = getPricedProductsInCategory(catalog, "pantry", NOW).map(
    (item) => item.product.slug,
  );
  assert.deepEqual(products.sort(), [
    "demo-basmati-rice-5kg",
    "demo-olive-oil-750ml",
    "demo-sunflower-oil-1-8l",
  ]);

  const categories = getCategoriesWithProducts(catalog, NOW);
  assert.equal(categories.length, 6);
  const dairy = categories.find((item) => item.category.slug === "dairy")!;
  assert.equal(dairy.products.length, 4);
});

test("store summary lists branches, active offers, and flyers", () => {
  const catalog = buildDemoSeoCatalog(NOW);
  const fresh = getStoreSummary(catalog, "demo-fresh-market", NOW)!;
  assert.equal(fresh.branches.length, 2);
  assert.equal(fresh.activeOffers.length, 4);
  assert.equal(fresh.activeFlyers.length, 1);
  assert.equal(fresh.activeFlyers[0].id, DEMO_SEO_FLYER_IDS.freshWeekly);
  assert.equal(getStoreSummary(catalog, "missing-store", NOW), null);

  const activeFlyers = getActiveFlyers(catalog, NOW);
  assert.deepEqual(
    activeFlyers.map((flyer) => flyer.id).sort(),
    [DEMO_SEO_FLYER_IDS.freshWeekly, DEMO_SEO_FLYER_IDS.valueWeekly].sort(),
  );
});

test("demo catalog references are consistent", () => {
  const catalog = buildDemoSeoCatalog(NOW);
  const storeSlugs = new Set(catalog.stores.map((store) => store.slug));
  const productSlugs = new Set(catalog.products.map((product) => product.slug));
  const categorySlugs = new Set(catalog.categories.map((category) => category.slug));

  for (const product of catalog.products) {
    assert.ok(product.categorySlug === null || categorySlugs.has(product.categorySlug));
  }
  for (const price of catalog.prices) {
    assert.ok(productSlugs.has(price.productSlug));
    assert.ok(storeSlugs.has(price.storeSlug));
  }
  for (const offer of catalog.offers) {
    assert.ok(productSlugs.has(offer.productSlug));
    assert.ok(storeSlugs.has(offer.storeSlug));
  }
  for (const flyer of catalog.flyers) {
    assert.ok(storeSlugs.has(flyer.storeSlug));
  }
  // Offer ids are unique and URL-safe.
  const ids = catalog.offers.map((offer) => offer.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^[a-z0-9-]+$/);
  }
});

test("sitemap includes active SEO pages for both locales with hreflang alternates", () => {
  const catalog = buildDemoSeoCatalog(NOW);
  const entries = buildSitemapEntries(catalog, NOW);
  const urls = entries.map((entry) => entry.url);
  const set = new Set(urls);

  assert.equal(set.size, urls.length, "sitemap URLs are unique");

  for (const expected of [
    "http://localhost:3000/en",
    "http://localhost:3000/ar",
    "http://localhost:3000/en/uae",
    "http://localhost:3000/ar/uae",
    "http://localhost:3000/en/uae/offers",
    "http://localhost:3000/ar/uae/offers",
    "http://localhost:3000/en/uae/dubai/offers",
    "http://localhost:3000/ar/uae/dubai/offers",
    "http://localhost:3000/en/uae/abu-dhabi/offers",
    "http://localhost:3000/en/uae/sharjah/offers",
    "http://localhost:3000/en/uae/products/demo-onions-1kg",
    "http://localhost:3000/ar/uae/products/demo-onions-1kg",
    "http://localhost:3000/en/uae/categories/dairy",
    "http://localhost:3000/en/uae/supermarkets/demo-fresh-market",
    "http://localhost:3000/en/uae/supermarkets/demo-fresh-market/branches/al-barsha-demo",
    "http://localhost:3000/en/uae/flyers/demo-flyer-demo-fresh-market-weekly",
    "http://localhost:3000/en/uae/offers/demo-offer-demo-full-cream-milk-1l-demo-fresh-market-all",
  ]) {
    assert.ok(set.has(expected), `missing sitemap URL: ${expected}`);
  }

  // Expired, paused, and future offers are never listed.
  assert.equal(urls.some((url) => url.includes("demo-offer-full-cream-milk-expired")), false);
  assert.equal(urls.some((url) => url.includes("demo-offer-brown-bread-paused")), false);
  assert.equal(urls.some((url) => url.includes("demo-offer-drinking-water-future")), false);

  // Expired flyers and empty emirates are skipped.
  assert.equal(urls.some((url) => url.includes("demo-flyer-demo-fresh-market-expired")), false);
  assert.equal(urls.some((url) => url.includes("/uae/ajman")), false);
  assert.equal(urls.some((url) => url.includes("/uae/fujairah")), false);

  // Noindex pages are not in the sitemap.
  for (const excluded of ["/search", "/cart", "/stores", "/admin"]) {
    assert.equal(urls.some((url) => url.includes(excluded)), false, excluded);
  }

  for (const entry of entries) {
    const languages = entry.alternates?.languages as Record<string, string>;
    assert.ok(languages.en);
    assert.ok(languages.ar);
    assert.ok(languages["x-default"]);
    assert.equal(languages["x-default"], languages.en);
    assert.ok(entry.url === languages.en || entry.url === languages.ar);
    assert.equal(entry.changeFrequency !== undefined, true);
    if (entry.lastModified) {
      assert.equal(Number.isNaN(new Date(entry.lastModified).getTime()), false);
    }
  }

  // Each path appears once per locale.
  const enCount = urls.filter((url) => url.startsWith("http://localhost:3000/en")).length;
  const arCount = urls.filter((url) => url.startsWith("http://localhost:3000/ar")).length;
  assert.equal(enCount, arCount);
  assert.equal(entries.length % 2, 0);
});

test("metadata builder sets canonical, hreflang, Open Graph, Twitter, and robots", () => {
  const path = "/uae/products/demo-onions-1kg";
  const alternates = buildSeoAlternates("en", path);
  assert.equal(alternates.canonical, "http://localhost:3000/en/uae/products/demo-onions-1kg");
  assert.equal(alternates.languages.en, "http://localhost:3000/en/uae/products/demo-onions-1kg");
  assert.equal(alternates.languages.ar, "http://localhost:3000/ar/uae/products/demo-onions-1kg");
  assert.equal(alternates.languages["x-default"], alternates.languages.en);

  const metadata = buildSeoMetadata({
    locale: "en",
    siteName: "SmartBasket UAE",
    title: "Onions 1 kg price comparison in the UAE",
    description: "Compare onion prices across UAE supermarkets.",
    path,
    keywords: ["onions", "UAE grocery prices"],
  });

  assert.equal(metadata.title, "Onions 1 kg price comparison in the UAE");
  assert.equal(metadata.alternates?.canonical, "http://localhost:3000/en/uae/products/demo-onions-1kg");
  assert.deepEqual(metadata.alternates?.languages, alternates.languages);
  assert.equal(metadata.robots && typeof metadata.robots === "object" ? metadata.robots.index : null, true);

  const og = metadata.openGraph as Record<string, unknown>;
  assert.equal(og.type, "website");
  assert.equal(og.siteName, "SmartBasket UAE");
  assert.equal(og.locale, "en_AE");
  assert.equal(og.url, alternates.canonical);
  assert.equal(Array.isArray(og.images) && og.images.length, 1);
  assert.equal(
    (og.images as Array<{ url: string }>)[0].url,
    "http://localhost:3000/og/smartbasket-uae.png",
  );

  const twitter = metadata.twitter as Record<string, unknown>;
  assert.equal(twitter.card, "summary_large_image");
  assert.equal(twitter.title, "Onions 1 kg price comparison in the UAE | SmartBasket UAE");
  assert.deepEqual(twitter.images, ["http://localhost:3000/og/smartbasket-uae.png"]);

  const arabic = buildSeoMetadata({
    locale: "ar",
    siteName: "سمارت باسكت الإمارات",
    title: "مقارنة أسعار البصل",
    description: "قارن أسعار البصل في الإمارات.",
    path,
  });
  assert.equal(arabic.alternates?.canonical, "http://localhost:3000/ar/uae/products/demo-onions-1kg");
  assert.equal((arabic.openGraph as Record<string, unknown>).locale, "ar_AE");

  const noindex = buildSeoMetadata({
    locale: "en",
    siteName: "SmartBasket UAE",
    title: "Expired offer",
    description: "This offer has expired.",
    path: "/uae/offers/expired",
    index: false,
  });
  assert.equal(noindex.robots && typeof noindex.robots === "object" ? noindex.robots.index : null, false);
  assert.equal(noindex.robots && typeof noindex.robots === "object" ? noindex.robots.follow : null, true);
});

test("structured data builders return valid schema types and fields", () => {
  const organization = buildOrganizationJsonLd({
    name: "SmartBasket UAE",
    logoUrl: "http://localhost:3000/icon.svg",
  });
  assert.equal(organization["@type"], "Organization");
  assert.equal(organization["@id"], "http://localhost:3000/#organization");
  assert.equal((organization.areaServed as Record<string, unknown>).name, "United Arab Emirates");

  const breadcrumb = buildBreadcrumbJsonLd("ar", [
    { name: "الرئيسية", path: "" },
    { name: "الإمارات", path: "/uae" },
    { name: "العروض", path: "/uae/offers" },
  ]);
  assert.equal(breadcrumb["@type"], "BreadcrumbList");
  const items = breadcrumb.itemListElement as Array<Record<string, unknown>>;
  assert.equal(items.length, 3);
  assert.equal(items[0].position, 1);
  assert.equal(items[0].item, "http://localhost:3000/ar");
  assert.equal(items[2].item, "http://localhost:3000/ar/uae/offers");

  const product = buildProductJsonLd({
    name: "Onions 1 kg",
    description: "Onions 1 kg price comparison in the UAE.",
    url: "http://localhost:3000/en/uae/products/demo-onions-1kg",
    sku: "6290000000110",
    brand: "Demo Farm",
    category: "Produce",
    offers: [
      {
        price: 3.75,
        url: "http://localhost:3000/en/uae/offers/demo-offer-1",
        sellerName: "Demo Fresh Market",
        sellerUrl: "http://localhost:3000/en/uae/supermarkets/demo-fresh-market",
        isOffer: true,
        validFrom: "2026-12-23T00:00:00.000Z",
        validUntil: "2027-01-02T00:00:00.000Z",
      },
      {
        price: 4.5,
        url: "http://localhost:3000/en/uae/products/demo-onions-1kg",
        sellerName: "Demo Value Grocers",
        sellerUrl: "http://localhost:3000/en/uae/supermarkets/demo-value-grocers",
        isOffer: false,
      },
    ],
  });
  assert.equal(product["@type"], "Product");
  assert.equal(product.sku, "6290000000110");
  assert.equal((product.brand as Record<string, unknown>).name, "Demo Farm");
  const offers = product.offers as Array<Record<string, unknown>>;
  assert.equal(offers.length, 2);
  assert.equal(offers[0]["@type"], "Offer");
  assert.equal(offers[0].price, "3.75");
  assert.equal(offers[0].priceCurrency, "AED");
  assert.equal(offers[0].priceValidUntil, "2027-01-02T00:00:00.000Z");
  assert.equal(offers[1].priceValidUntil, undefined);

  const offerPage = buildOfferPageJsonLd({
    product: {
      name: "Onions 1 kg",
      description: "Onions 1 kg offer at Demo Fresh Market.",
      url: "http://localhost:3000/en/uae/products/demo-onions-1kg",
    },
    offer: {
      name: "Onions 1 kg offer",
      description: "Onions 1 kg for 3.75 AED.",
      url: "http://localhost:3000/en/uae/offers/demo-offer-1",
      price: 3.75,
      validFrom: "2026-12-23T00:00:00.000Z",
      validTo: "2027-01-02T00:00:00.000Z",
      sellerName: "Demo Fresh Market",
      sellerUrl: "http://localhost:3000/en/uae/supermarkets/demo-fresh-market",
    },
  });
  const graph = offerPage["@graph"] as Array<Record<string, unknown>>;
  assert.equal(graph.length, 2);
  assert.equal(graph[0]["@type"], "Product");
  assert.equal(graph[1]["@type"], "Offer");
  assert.equal(graph[1].price, "3.75");
  assert.equal(graph[1].priceValidUntil, "2027-01-02T00:00:00.000Z");
  assert.deepEqual(graph[1].itemOffered, { "@id": "http://localhost:3000/en/uae/products/demo-onions-1kg#product" });

  const store = buildGroceryStoreJsonLd({
    name: "Demo Fresh Market - Al Barsha (Demo)",
    url: "http://localhost:3000/en/uae/supermarkets/demo-fresh-market/branches/al-barsha-demo",
    telephone: "+971 4 000 0001",
    address: {
      streetAddress: "Sample address, Al Barsha, Dubai",
      addressLocality: "Al Barsha",
      addressRegion: "Dubai",
    },
    geo: { latitude: 25.112, longitude: 55.199 },
    openingHours: "08:00 - 23:00",
    parent: {
      name: "Demo Fresh Market",
      url: "http://localhost:3000/en/uae/supermarkets/demo-fresh-market",
    },
  });
  assert.equal(store["@type"], "GroceryStore");
  const address = store.address as Record<string, unknown>;
  assert.equal(address.addressCountry, "AE");
  assert.equal(address.addressRegion, "Dubai");
  const geo = store.geo as Record<string, unknown>;
  assert.equal(geo.latitude, 25.112);
  assert.equal((store.parentOrganization as Record<string, unknown>).name, "Demo Fresh Market");

  const list = buildItemListJsonLd({
    name: "Grocery offers in the UAE",
    url: "http://localhost:3000/en/uae/offers",
    items: [
      { name: "Offer A", url: "http://localhost:3000/en/uae/offers/a" },
      { name: "Offer B", url: "http://localhost:3000/en/uae/offers/b" },
    ],
  });
  assert.equal(list["@type"], "ItemList");
  assert.equal(list.numberOfItems, 2);
  assert.equal((list.itemListElement as Array<Record<string, unknown>>)[1].position, 2);

  const page = buildCollectionPageJsonLd({
    name: "Grocery offers in the UAE",
    description: "Browse active grocery offers.",
    url: "http://localhost:3000/en/uae/offers",
    locale: "en",
    items: [{ name: "Offer A", url: "http://localhost:3000/en/uae/offers/a" }],
  });
  assert.equal(page["@type"], "CollectionPage");
  assert.equal(page.inLanguage, "en");
  assert.equal((page.mainEntity as Record<string, unknown>)["@type"], "ItemList");
});

test("date and text helpers localize output", () => {
  assert.equal(formatSeoDate(null, "en"), "—");
  assert.equal(formatSeoDate("not-a-date", "en"), "—");
  const en = formatSeoDate("2026-12-21T08:00:00.000Z", "en");
  assert.match(en, /2026/);
  const ar = formatSeoDate("2026-12-21T08:00:00.000Z", "ar");
  assert.notEqual(ar, "—");
  assert.equal(localizeText("ar", "Milk", "حليب"), "حليب");
  assert.equal(localizeText("en", "Milk", "حليب"), "Milk");
  assert.equal(localizeText("ar", "Milk", null), "Milk");
});
