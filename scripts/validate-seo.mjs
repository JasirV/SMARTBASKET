#!/usr/bin/env node
/**
 * Runtime SEO validation against a running production server.
 *
 * Usage: BASE_URL=http://127.0.0.1:3101 node scripts/validate-seo.mjs
 *
 * Checks the sitemap, robots.txt, canonical tags, hreflang alternates,
 * Open Graph and Twitter metadata, JSON-LD structured data, expired content
 * noindex rules, and that every sitemap URL returns 200.
 */

const BASE = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");

let passed = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
  } else {
    failures.push(`${name}${detail ? `: ${detail}` : ""}`);
  }
}

async function fetchText(path) {
  const response = await fetch(`${BASE}${path}`, { redirect: "manual" });
  const text = await response.text();
  return { status: response.status, text, headers: response.headers };
}

function decodeXml(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractJsonLd(html) {
  const blocks = [];
  const regex = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      blocks.push(JSON.parse(match[1]));
    } catch (error) {
      failures.push(`Invalid JSON-LD JSON: ${error.message}`);
    }
  }
  return blocks;
}

function collectTypes(blocks) {
  const types = [];
  function visit(node) {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node || typeof node !== "object") return;
    if (typeof node["@type"] === "string") types.push(node["@type"]);
    for (const value of Object.values(node)) visit(value);
  }
  blocks.forEach(visit);
  return types;
}

function metaContent(html, pattern) {
  const match = html.match(pattern);
  return match ? match[1] : null;
}

async function main() {
  // ---- robots.txt ----
  const robots = await fetchText("/robots.txt");
  check("robots.txt returns 200", robots.status === 200, `status ${robots.status}`);
  check("robots.txt lists sitemap", /Sitemap:\s*http/i.test(robots.text));
  check("robots.txt disallows admin", robots.text.includes("/en/admin") && robots.text.includes("/ar/admin"));
  check("robots.txt disallows search and cart", robots.text.includes("/en/search") && robots.text.includes("/en/cart"));
  check("robots.txt disallows api", robots.text.includes("/api/"));

  // ---- sitemap.xml ----
  const sitemap = await fetchText("/sitemap.xml");
  check("sitemap.xml returns 200", sitemap.status === 200, `status ${sitemap.status}`);
  const locs = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeXml(m[1]));
  check("sitemap has URLs", locs.length > 20, `found ${locs.length}`);
  check("sitemap URLs are unique", new Set(locs).size === locs.length);
  check("sitemap has xhtml alternates", sitemap.text.includes('hreflang="en"') && sitemap.text.includes('hreflang="ar"') && sitemap.text.includes('hreflang="x-default"'));

  const paths = new Set(locs.map((url) => new URL(url).pathname));
  for (const required of [
    "/en/uae",
    "/ar/uae",
    "/en/uae/offers",
    "/ar/uae/offers",
    "/en/uae/dubai/offers",
    "/en/uae/abu-dhabi/offers",
    "/en/uae/sharjah/offers",
    "/en/uae/products/demo-onions-1kg",
    "/ar/uae/products/demo-onions-1kg",
    "/en/uae/categories/dairy",
    "/en/uae/supermarkets/demo-fresh-market",
    "/en/uae/supermarkets/demo-fresh-market/branches/al-barsha-demo",
    "/en/uae/flyers/demo-flyer-demo-fresh-market-weekly",
    "/en/uae/offers/demo-offer-demo-full-cream-milk-1l-demo-fresh-market-all",
  ]) {
    check(`sitemap includes ${required}`, paths.has(required));
  }
  for (const forbidden of [
    "demo-offer-full-cream-milk-expired",
    "demo-offer-brown-bread-paused",
    "demo-offer-drinking-water-future",
    "demo-flyer-demo-fresh-market-expired",
    "/uae/ajman",
    "/search",
    "/cart",
    "/stores",
    "/admin",
  ]) {
    check(`sitemap excludes ${forbidden}`, ![...paths].some((path) => path.includes(forbidden)));
  }

  // Every sitemap URL responds 200. Sitemap hosts use NEXT_PUBLIC_SITE_URL,
  // so fetch each path from the server under test.
  let badUrls = [];
  for (const url of locs) {
    const path = new URL(url).pathname;
    const response = await fetch(`${BASE}${path}`, { redirect: "manual" });
    if (response.status !== 200) badUrls.push(`${path} (${response.status})`);
  }
  check("every sitemap URL returns 200", badUrls.length === 0, badUrls.slice(0, 8).join(", "));

  // ---- Shared metadata on key pages ----
  async function checkPage(path, expectations) {
    const { status, text } = await fetchText(path);
    check(`${path} returns 200`, status === 200, `status ${status}`);
    const canonical = metaContent(text, /<link rel="canonical" href="([^"]+)"/);
    check(`${path} has canonical`, Boolean(canonical), "missing canonical");
    if (expectations.canonicalPath && canonical) {
      check(
        `${path} canonical is ${expectations.canonicalPath}`,
        new URL(canonical).pathname === expectations.canonicalPath,
        canonical,
      );
    }
    const hreflangs = [...text.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]);
    const langMap = Object.fromEntries(hreflangs);
    check(`${path} has hreflang en/ar/x-default`, Boolean(langMap.en && langMap.ar && langMap["x-default"]), JSON.stringify(langMap));
    check(`${path} has og:title`, /<meta property="og:title" content="[^"]+"/.test(text));
    check(`${path} has og:description`, /<meta property="og:description" content="[^"]+"/.test(text));
    check(`${path} has og:url`, /<meta property="og:url" content="http:\/\/[^"]+"/.test(text));
    check(`${path} has og:image`, /<meta property="og:image" content="http:\/\/[^"]+\/og\/smartbasket-uae\.png"/.test(text));
    check(`${path} has twitter:card`, /<meta name="twitter:card" content="summary_large_image"/.test(text));
    check(`${path} has a title`, /<title>[^<]+<\/title>/.test(text));

    const robotsMeta = metaContent(text, /<meta name="robots" content="([^"]+)"/);
    if (expectations.index === false) {
      check(`${path} is noindex`, Boolean(robotsMeta && robotsMeta.includes("noindex")), `robots="${robotsMeta}"`);
    } else if (expectations.index === true) {
      check(`${path} is indexable`, Boolean(robotsMeta && !robotsMeta.includes("noindex")), `robots="${robotsMeta}"`);
    }

    const blocks = extractJsonLd(text);
    const types = collectTypes(blocks);
    const normalizedTypes = types.map((type) => type.replace("https://schema.org/", ""));
    for (const requiredType of expectations.types ?? []) {
      check(`${path} has ${requiredType} JSON-LD`, normalizedTypes.includes(requiredType), `types: ${[...new Set(normalizedTypes)].join(", ")}`);
    }
    if (expectations.lang) {
      check(`${path} html lang=${expectations.lang}`, new RegExp(`<html[^>]*lang="${expectations.lang}"`).test(text));
    }
    if (expectations.dir) {
      check(`${path} html dir=${expectations.dir}`, new RegExp(`<html[^>]*dir="${expectations.dir}"`).test(text));
    }
    if (expectations.contains) {
      for (const snippet of expectations.contains) {
        check(`${path} contains "${snippet}"`, text.includes(snippet));
      }
    }
    if (expectations.textRegex) {
      for (const [name, regex] of expectations.textRegex) {
        check(`${path} ${name}`, regex.test(text));
      }
    }
    return { text, blocks, types: normalizedTypes };
  }

  await checkPage("/en/uae/offers", {
    canonicalPath: "/en/uae/offers",
    index: true,
    types: ["Organization", "BreadcrumbList", "CollectionPage", "ItemList"],
    lang: "en",
    contains: ["Grocery offers in the UAE"],
  });
  await checkPage("/ar/uae/offers", {
    canonicalPath: "/ar/uae/offers",
    index: true,
    types: ["Organization", "BreadcrumbList", "CollectionPage"],
    lang: "ar",
    dir: "rtl",
    contains: ["عروض البقالة في الإمارات"],
  });

  const product = await checkPage("/en/uae/products/demo-onions-1kg", {
    canonicalPath: "/en/uae/products/demo-onions-1kg",
    index: true,
    types: ["Organization", "BreadcrumbList", "Product", "Offer"],
    contains: ["Onions 1 kg", "3.75", "Demo Fresh Market", "Not verified", "price comparison"],
  });
  const productJsonLd = product.blocks.flatMap((block) => (Array.isArray(block["@graph"]) ? block["@graph"] : [block])).find((node) => node["@type"] === "Product");
  check("product JSON-LD has offers", Array.isArray(productJsonLd?.offers) && productJsonLd.offers.length >= 3, `offers: ${productJsonLd?.offers?.length}`);
  check("product JSON-LD offer has AED and priceValidUntil", productJsonLd?.offers?.some((offer) => offer.priceCurrency === "AED" && offer.priceValidUntil));
  const hreflangOnProduct = Object.fromEntries([...product.text.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  check("product hreflang ar points to Arabic URL", (hreflangOnProduct.ar ?? "").endsWith("/ar/uae/products/demo-onions-1kg"));
  check("product hreflang x-default points to English URL", (hreflangOnProduct["x-default"] ?? "").endsWith("/en/uae/products/demo-onions-1kg"));

  await checkPage("/ar/uae/products/demo-onions-1kg", {
    canonicalPath: "/ar/uae/products/demo-onions-1kg",
    index: true,
    types: ["Organization", "BreadcrumbList", "Product"],
    lang: "ar",
    dir: "rtl",
  });

  await checkPage("/en/uae/dubai/offers", {
    canonicalPath: "/en/uae/dubai/offers",
    index: true,
    types: ["Organization", "BreadcrumbList", "CollectionPage"],
  });
  await checkPage("/en/uae/supermarkets/demo-fresh-market", {
    canonicalPath: "/en/uae/supermarkets/demo-fresh-market",
    index: true,
    types: ["Organization", "BreadcrumbList", "ItemList"],
  });
  const branch = await checkPage("/en/uae/supermarkets/demo-fresh-market/branches/al-barsha-demo", {
    canonicalPath: "/en/uae/supermarkets/demo-fresh-market/branches/al-barsha-demo",
    index: true,
    types: ["Organization", "BreadcrumbList", "GroceryStore"],
    contains: ["Al Barsha (Demo)", "Directions on Google Maps"],
  });
  check("branch JSON-LD has address and geo", branch.blocks.some((block) => block["@type"] === "GroceryStore" && block.address?.addressCountry === "AE" && block.geo?.latitude === 25.112));

  await checkPage("/en/uae/categories/dairy", {
    canonicalPath: "/en/uae/categories/dairy",
    index: true,
    types: ["Organization", "BreadcrumbList", "CollectionPage", "ItemList"],
  });
  await checkPage("/en/uae/flyers/demo-flyer-demo-fresh-market-weekly", {
    canonicalPath: "/en/uae/flyers/demo-flyer-demo-fresh-market-weekly",
    index: true,
    types: ["Organization", "BreadcrumbList", "CollectionPage"],
  });
  await checkPage("/en/uae/offers/demo-offer-demo-full-cream-milk-1l-demo-fresh-market-all", {
    canonicalPath: "/en/uae/offers/demo-offer-demo-full-cream-milk-1l-demo-fresh-market-all",
    index: true,
    types: ["Organization", "BreadcrumbList", "Product", "Offer"],
  });
  await checkPage("/en/uae", {
    canonicalPath: "/en/uae",
    index: true,
    types: ["Organization", "BreadcrumbList", "CollectionPage", "ItemList"],
  });
  await checkPage("/en/uae/dubai", {
    canonicalPath: "/en/uae/dubai",
    index: true,
    types: ["Organization", "BreadcrumbList", "CollectionPage"],
    contains: ["Dubai"],
  });
  await checkPage("/en", {
    canonicalPath: "/en",
    index: true,
    types: ["Organization", "WebSite"],
  });

  // ---- Content rules ----
  await checkPage("/en/uae/offers/demo-offer-full-cream-milk-expired", {
    canonicalPath: "/en/uae/offers/demo-offer-full-cream-milk-expired",
    index: false,
    types: ["Organization", "BreadcrumbList"],
    contains: ["Expired"],
  });
  const expiredOffer = await fetchText("/en/uae/offers/demo-offer-full-cream-milk-expired");
  const expiredTypes = collectTypes(extractJsonLd(expiredOffer.text));
  check("expired offer page has no Offer JSON-LD", !expiredTypes.includes("Offer"), expiredTypes.join(", "));

  await checkPage("/en/uae/flyers/demo-flyer-demo-fresh-market-expired", {
    canonicalPath: "/en/uae/flyers/demo-flyer-demo-fresh-market-expired",
    index: false,
    types: ["Organization", "BreadcrumbList"],
  });

  // Paused and future offers are not public pages.
  for (const path of [
    "/en/uae/offers/demo-offer-brown-bread-paused",
    "/en/uae/offers/demo-offer-drinking-water-future",
    "/en/uae/products/does-not-exist",
    "/en/uae/categories/does-not-exist",
    "/en/uae/supermarkets/does-not-exist",
    "/en/uae/ajman",
    "/en/uae/ajman/offers",
    "/en/uae/not-a-real-emirate",
  ]) {
    const response = await fetchText(path);
    const robots = metaContent(response.text, /<meta name="robots" content="([^"]+)"/);
    check(
      `${path} is not indexable (404 or noindex)`,
      response.status === 404 || Boolean(robots && robots.includes("noindex")),
      `status ${response.status}, robots="${robots}"`,
    );
  }

  const searchPage = await fetchText("/en/search");
  const searchRobots = metaContent(searchPage.text, /<meta name="robots" content="([^"]+)"/);
  check("search page is noindex", Boolean(searchRobots && searchRobots.includes("noindex")), `robots="${searchRobots}"`);

  // ---- Assets and performance basics ----
  const ogImage = await fetch(`${BASE}/og/smartbasket-uae.png`);
  check("OG image returns 200", ogImage.status === 200, `status ${ogImage.status}`);
  check("OG image is PNG", (ogImage.headers.get("content-type") ?? "").includes("image/png"));
  const home = await fetchText("/en");
  check("self-hosted font files are preloaded", /_next\/static\/media\/[^"]+\.woff2/.test(home.text));
  const homeTypes = collectTypes(extractJsonLd(home.text));
  check("home has WebSite and Organization JSON-LD", homeTypes.includes("WebSite") && homeTypes.includes("Organization"));
  check("home lists UAE directory link", home.text.includes("/en/uae/offers") && home.text.includes("/en/uae"));
  check("home OG image uses absolute URL", /<meta property="og:image" content="http:\/\/[^"]+\/og\/smartbasket-uae\.png"/.test(home.text));

  console.log(`\nSEO validation: ${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    for (const failure of failures) console.error(`FAIL ${failure}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
