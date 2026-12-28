import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function formatAed(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
  }).format(value);
}

function formatDateTime(value: string | null, locale: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(date);
}

export default async function AdminReportsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requirePermissionPage(locale, "reports.read");
  const t = await getTranslations({ locale, namespace: "Admin.reports" });

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);

  const { data, error } = await supabase
    .from("comparison_statistics")
    .select("*")
    .order("product_name_en", { ascending: true })
    .limit(200);

  const rows = data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      <p
        role="note"
        className="rounded-xl border border-warning/25 bg-warning/5 px-5 py-3 text-sm text-foreground"
      >
        {t("notice")}
      </p>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {t("loadError")}
        </p>
      ) : rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("empty")}</CardTitle>
          </CardHeader>
          <CardContent />
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-start text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t("product")}</th>
                  <th className="px-4 py-3 text-end font-medium">{t("supermarkets")}</th>
                  <th className="px-4 py-3 text-end font-medium">{t("min")}</th>
                  <th className="px-4 py-3 text-end font-medium">{t("max")}</th>
                  <th className="px-4 py-3 text-end font-medium">{t("avg")}</th>
                  <th className="px-4 py-3 text-end font-medium">{t("spread")}</th>
                  <th className="px-4 py-3 text-end font-medium">{t("offers")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("verified")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.product_id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {locale === "ar" ? row.product_name_ar : row.product_name_en}
                      </p>
                      {row.product_brand ? (
                        <p className="text-xs text-muted-foreground">{row.product_brand}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">{row.supermarket_count}</td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {formatAed(row.min_price, locale)}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {formatAed(row.max_price, locale)}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {formatAed(row.avg_price, locale)}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {formatAed(row.price_spread, locale)}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">{row.active_offer_count}</td>
                    <td className="px-4 py-3">
                      {row.last_verified_at ? (
                        <div className="flex flex-col gap-1">
                          <Badge variant="success" className="w-fit">
                            {row.verified_price_count}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(row.last_verified_at, locale)}
                          </span>
                        </div>
                      ) : (
                        <Badge variant="warning" className="w-fit">
                          {t("notVerified")}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
