import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminPriceHistoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await requirePermissionPage(locale, "reports.read");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  let query = supabase
    .from("price_history")
    .select("*")
    .order("recorded_at", { ascending: false })
    .limit(100);
  if (isManager) query = query.in("supermarket_id", user.supermarketIds);
  const { data, error } = await query;
  const rows = data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.price_history")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Recent price changes (append-only).</p></div>
      {error ? <p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p> : null}
      <div className="rounded-xl border border-border bg-surface overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Recorded</th>
              <th className="px-4 py-3 text-start font-medium">Product</th>
              <th className="px-4 py-3 text-start font-medium">Supermarket</th>
              <th className="px-4 py-3 text-start font-medium">Price</th>
              <th className="px-4 py-3 text-start font-medium">Type</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3 text-muted-foreground">{new Date(r.recorded_at).toLocaleString()}</td>
                <td className="px-4 py-3 font-mono text-xs">{r.product_id}</td>
                <td className="px-4 py-3 font-mono text-xs">{r.supermarket_id}</td>
                <td className="px-4 py-3 tabular-nums">{r.price}</td>
                <td className="px-4 py-3">{r.change_type}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}