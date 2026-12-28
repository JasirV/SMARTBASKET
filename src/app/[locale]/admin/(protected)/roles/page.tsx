import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RolesManager } from "@/features/admin/components/roles-manager";

export default async function AdminRolesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePermissionPage(locale, "roles.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const [rolesRes, permsRes, rpRes] = await Promise.all([
    supabase.from("roles").select("*").order("name"),
    supabase.from("permissions").select("*").order("code"),
    supabase.from("role_permissions").select("*"),
  ]);
  if (rolesRes.error) {
    return <div className="flex flex-col gap-4"><h1 className="text-2xl font-bold">{t("nav.roles")}</h1><p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p></div>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.roles")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Roles and their permissions.</p></div>
      <RolesManager roles={rolesRes.data ?? []} permissions={permsRes.data ?? []} rolePermissions={rpRes.data ?? []} />
    </div>
  );
}