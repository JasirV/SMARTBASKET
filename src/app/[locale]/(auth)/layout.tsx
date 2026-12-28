import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/layout/container";
import { Link } from "@/i18n/navigation";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("Auth");
  const nav = await getTranslations("Nav");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Container className="flex items-center justify-between gap-3 py-5">
        <Logo ariaLabel={`SmartBasket UAE - ${nav("home")}`} />
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {t("backHome")}
        </Link>
      </Container>
      <main
        id="main"
        className="flex flex-1 items-center justify-center px-4 pt-4 pb-16"
      >
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
