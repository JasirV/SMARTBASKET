import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ProductsManager } from "@/features/admin/components/products-manager";

export default async function AdminProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePermissionPage(locale, "products.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const [productsRes, catsRes] = await Promise.all([
    supabase.from("products").select("*").order("name_en"),
    supabase.from("categories").select("id, name_en, name_ar").order("display_order"),
  ]);
  if (productsRes.error || catsRes.error) {
    return <div className="flex flex-col gap-4"><h1 className="text-2xl font-bold">{t("nav.products")}</h1><p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p></div>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.products")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("overview.modules.products")}</p></div>
      <ProductsManager items={productsRes.data ?? []} categories={catsRes.data ?? []} />
    </div>
  );
}