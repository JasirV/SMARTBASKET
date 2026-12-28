import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { UsersManager } from "@/features/admin/components/users-manager";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminUsersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const actor = await requirePermissionPage(locale, "users.manage");
  const t = await getTranslations({ locale, namespace: "Admin.users" });

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);

  const [profilesResult, rolesResult, userRolesResult, scopeResult, marketsResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, is_active, created_at")
        .order("created_at", { ascending: true }),
      supabase.from("roles").select("id, name").order("name", { ascending: true }),
      supabase.from("user_roles").select("user_id, role_id"),
      supabase.from("supermarket_managers").select("user_id, supermarket_id"),
      supabase
        .from("supermarkets")
        .select("id, name_en, name_ar")
        .order("display_order", { ascending: true }),
    ]);

  const failed =
    profilesResult.error ||
    rolesResult.error ||
    userRolesResult.error ||
    scopeResult.error ||
    marketsResult.error;

  if (failed) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p role="alert" className="text-sm text-destructive">
          {t("loadError")}
        </p>
      </div>
    );
  }

  const emailById = new Map<string, string>();
  const admin = createSupabaseAdminClient();
  if (admin) {
    try {
      const { data } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      for (const user of data?.users ?? []) {
        if (user.email) emailById.set(user.id, user.email);
      }
    } catch {
      // Email is optional in the admin UI.
    }
  }

  const users = (profilesResult.data ?? []).map((profile) => ({
    id: profile.id,
    email: emailById.get(profile.id) ?? null,
    fullName: profile.full_name,
    isActive: profile.is_active,
    roleIds: (userRolesResult.data ?? [])
      .filter((row) => row.user_id === profile.id)
      .map((row) => row.role_id),
    supermarketIds: (scopeResult.data ?? [])
      .filter((row) => row.user_id === profile.id)
      .map((row) => row.supermarket_id),
  }));

  const roles = rolesResult.data ?? [];
  const supermarkets = (marketsResult.data ?? []).map((market) => ({
    id: market.id,
    nameEn: market.name_en,
    nameAr: market.name_ar,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>
      <UsersManager
        users={users}
        roles={roles}
        supermarkets={supermarkets}
        actorId={actor.id}
        actorIsSuperAdmin={actor.isSuperAdmin}
      />
    </div>
  );
}
