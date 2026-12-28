import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function formatDateTime(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(date);
}

export default async function AdminAuditPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requirePermissionPage(locale, "audit.read");
  const t = await getTranslations({ locale, namespace: "Admin.audit" });

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);

  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, occurred_at, actor_user_id, actor_type, action, table_name, record_pk")
    .order("occurred_at", { ascending: false })
    .limit(50);

  const rows = data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {t("loadError")}
        </p>
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            {t("empty")}
          </CardContent>
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t("time")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("actor")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("type")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("action")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("table")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("record")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {formatDateTime(row.occurred_at, locale)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {row.actor_user_id ?? t("system")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={row.actor_type === "user" ? "secondary" : "outline"}>
                        {row.actor_type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">{row.action}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.table_name ?? "—"}</td>
                    <td className="max-w-56 truncate px-4 py-3 font-mono text-xs text-muted-foreground">
                      {row.record_pk ?? "—"}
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
