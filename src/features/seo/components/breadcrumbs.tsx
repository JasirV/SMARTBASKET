import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buildBreadcrumbJsonLd, type BreadcrumbItemInput } from "../lib/jsonld";
import { JsonLd } from "./json-ld";

/**
 * Visible breadcrumb trail plus BreadcrumbList structured data.
 * Items use site-relative paths without a locale prefix.
 */
export async function Breadcrumbs({ items }: { items: BreadcrumbItemInput[] }) {
  const locale = await getLocale();
  const t = await getTranslations("Seo");
  const jsonLd = buildBreadcrumbJsonLd(locale, items);

  return (
    <>
      <JsonLd data={jsonLd} />
      <nav aria-label={t("breadcrumb")} className="min-w-0">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li
                key={`${item.path}-${index}`}
                className="flex min-w-0 items-center gap-1"
              >
                {isLast ? (
                  <span aria-current="page" className="truncate font-medium text-foreground">
                    {item.name}
                  </span>
                ) : (
                  <>
                    <Link
                      href={item.path || "/"}
                      className="truncate rounded-sm transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                    >
                      {item.name}
                    </Link>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 rtl:rotate-180"
                    />
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
