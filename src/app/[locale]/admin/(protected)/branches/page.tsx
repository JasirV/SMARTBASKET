import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { BranchesManager } from "@/features/admin/components/branches-manager";

export default async function AdminBranchesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await requirePermissionPage(locale, "supermarkets.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);

  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let branchesQuery = supabase.from("branches").select("*").order("name_en");
  let marketsQuery = supabase.from("supermarkets").select("id, name_en, name_ar").order("display_order");
  if (isManager) {
    branchesQuery = branchesQuery.in("supermarket_id", user.supermarketIds);
    marketsQuery = marketsQuery.in("id", user.supermarketIds);
  }
  const [branchesRes, marketsRes] = await Promise.all([branchesQuery, marketsQuery]);

  if (branchesRes.error || marketsRes.error) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">{t("nav.branches")}</h1>
        <p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("nav.branches")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("overview.modules.branches")}</p>
      </div>
      <BranchesManager items={branchesRes.data ?? []} supermarkets={marketsRes.data ?? []} />
    </div>
  );
}