import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { LoginForm } from "@/features/auth/components/login-form";
import { Link } from "@/i18n/navigation";
import { isStaffUser } from "@/lib/auth/permissions";
import { getAuthContext } from "@/lib/auth/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Auth" });

  return {
    title: t("adminLoginTitle"),
    description: t("adminLoginSubtitle"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminLoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <Suspense fallback={<AdminLoginFallback />}>
      <AdminLoginContent locale={locale} />
    </Suspense>
  );
}

function AdminLoginFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-64 w-full max-w-md rounded-xl bg-muted" aria-busy="true" />
    </div>
  );
}

async function AdminLoginContent({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "Auth" });
  const nav = await getTranslations({ locale, namespace: "Nav" });
  const auth = await getAuthContext();

  if (
    auth.configured &&
    auth.user &&
    auth.user.isActive &&
    isStaffUser(auth.user.roles, auth.user.permissions)
  ) {
    redirect(`/${locale}/admin`);
  }

  const hasNonStaffSession = Boolean(auth.user && auth.user.isActive);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo ariaLabel={`SmartBasket UAE - ${nav("home")}`} />
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
            {t("continueToSite")}
          </Link>
        </div>
      </header>

      <main
        id="main"
        className="flex flex-1 items-center justify-center px-4 py-12"
      >
        <div className="w-full max-w-md">
          <Card>
            <CardHeader>
              <span className="mb-2 inline-flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </span>
              <CardTitle className="text-2xl">{t("adminLoginTitle")}</CardTitle>
              <CardDescription>{t("adminLoginSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {!auth.configured ? (
                <p
                  role="note"
                  className="rounded-md border border-warning/25 bg-warning/5 px-4 py-3 text-sm text-foreground"
                >
                  {t("notConfigured")}
                </p>
              ) : hasNonStaffSession ? (
                <div className="flex flex-col gap-4">
                  <p
                    role="alert"
                    className="rounded-md border border-warning/25 bg-warning/5 px-4 py-3 text-sm text-foreground"
                  >
                    {t("signedInNoAccess")}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <SignOutButton />
                    <Button asChild variant="ghost">
                      <Link href="/">{t("continueToSite")}</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <LoginForm intent="admin" />
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
