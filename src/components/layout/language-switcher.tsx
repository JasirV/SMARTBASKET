"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("Nav");

  const otherLocale =
    routing.locales.find((item) => item !== locale) ?? routing.defaultLocale;
  const label = otherLocale === "ar" ? "العربية" : "English";

  return (
    <Button
      asChild
      variant="ghost"
      size="sm"
      className={cn("h-11 px-2 sm:px-3", className)}
    >
      <Link
        href={pathname}
        locale={otherLocale}
        aria-label={`${t("language")}: ${label}`}
      >
        <Languages className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">{label}</span>
      </Link>
    </Button>
  );
}
