import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CategoriesManager } from "@/features/admin/components/categories-manager";

export default async function AdminCategoriesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePermissionPage(locale, "products.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const { data, error } = await supabase.from("categories").select("*").order("display_order");
  if (error) {
    return <div className="flex flex-col gap-4"><h1 className="text-2xl font-bold">{t("nav.categories")}</h1><p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p></div>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.categories")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("overview.modules.products")}</p></div>
      <CategoriesManager items={data ?? []} />
    </div>
  );
}