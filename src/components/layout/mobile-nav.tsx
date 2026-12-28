"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Link } from "@/i18n/navigation";

const navLinks = [
  { href: "/uae/offers", key: "offers" },
  { href: "/#flyers", key: "flyers" },
  { href: "/#categories", key: "categories" },
  { href: "/#compare", key: "compare" },
  { href: "/#cities", key: "cities" },
  { href: "/uae", key: "uae" },
  { href: "/search", key: "search" },
  { href: "/stores", key: "stores" },
] as const;

export function MobileNav() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const [open, setOpen] = useState(false);

  // Open the sheet from the inline start side in each reading direction.
  const side = locale === "ar" ? "left" : "right";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label={t("openMenu")}
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side={side}
        closeLabel={t("closeMenu")}
        className="w-[85%] max-w-xs gap-0 p-0"
      >
        <SheetHeader className="pb-4">
          <SheetTitle>{t("menuTitle")}</SheetTitle>
          <SheetDescription>{t("menuDescription")}</SheetDescription>
        </SheetHeader>
        <nav aria-label={t("menuTitle")} className="flex flex-col gap-1 px-3">
          {navLinks.map((link) => (
            <SheetClose asChild key={link.key}>
              <Link
                href={link.href}
                className="rounded-md px-3 py-3 text-base font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                {t(link.key)}
              </Link>
            </SheetClose>
          ))}
        </nav>
        <div className="my-4">
          <Separator />
        </div>
        <div className="flex flex-col gap-2 px-6 pb-6">
          <SheetClose asChild>
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">{t("login")}</Link>
            </Button>
          </SheetClose>
          <SheetClose asChild>
            <Button asChild className="w-full">
              <Link href="/register">{t("register")}</Link>
            </Button>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
