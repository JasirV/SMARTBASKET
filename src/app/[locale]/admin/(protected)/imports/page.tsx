import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ImportsManager } from "@/features/admin/components/imports-manager";

export default async function AdminImportsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePermissionPage(locale, "imports.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const [sourcesRes, jobsRes] = await Promise.all([
    supabase.from("data_sources").select("*").order("name"),
    supabase.from("data_import_jobs").select("*").order("created_at", { ascending: false }).limit(50),
  ]);
  if (sourcesRes.error || jobsRes.error) {
    return <div className="flex flex-col gap-4"><h1 className="text-2xl font-bold">{t("nav.imports")}</h1><p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p></div>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.imports")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("overview.modules.imports")}</p></div>
      <ImportsManager sources={sourcesRes.data ?? []} jobs={jobsRes.data ?? []} />
    </div>
  );
}