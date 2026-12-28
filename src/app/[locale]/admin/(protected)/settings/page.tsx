import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SettingsManager } from "@/features/admin/components/settings-manager";

export default async function AdminSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const auth = await getAuthContext();
  if (!auth.configured || !auth.user) redirect(`/${locale}/admin/login`);
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, preferred_locale, phone")
    .eq("id", auth.user.id)
    .maybeSingle();
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.settings")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Your profile settings.</p></div>
      <SettingsManager profile={profile ?? { id: auth.user.id, full_name: null, preferred_locale: "en", phone: null }} />
    </div>
  );
}