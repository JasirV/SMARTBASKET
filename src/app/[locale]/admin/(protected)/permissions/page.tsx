import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminPermissionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePermissionPage(locale, "roles.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const { data, error } = await supabase.from("permissions").select("*").order("code");
  const rows = data ?? [];
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.permissions")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Permission codes (configuration).</p></div>
      {error ? <p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p> : null}
      <div className="rounded-xl border border-border bg-surface overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Code</th>
              <th className="px-4 py-3 text-start font-medium">Description</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-mono text-xs">{r.code}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.description ?? "—"}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={2} className="px-4 py-6 text-sm text-muted-foreground">No records.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}