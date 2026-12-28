import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SupermarketsManager } from "@/features/admin/components/supermarkets-manager";

export default async function AdminSupermarketsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const user = await requirePermissionPage(locale, "supermarkets.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);

  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let query = supabase
    .from("supermarkets")
    .select("*")
    .order("display_order", { ascending: true });
  if (isManager) query = query.in("id", user.supermarketIds);
  const { data, error } = await query;

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">{t("nav.supermarkets")}</h1>
        <p role="alert" className="text-sm text-destructive">
          {t("errors.generic")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("nav.supermarkets")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {t("overview.modules.supermarkets")}
        </p>
      </div>
      <SupermarketsManager items={data ?? []} />
    </div>
  );
}