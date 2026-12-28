import { getLocale, getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { CartButton } from "@/components/cart/cart-button";
import { SearchBar } from "@/components/search/search-bar";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { Container } from "./container";
import { LanguageSwitcher } from "./language-switcher";
import { LocationSelector } from "./location-selector";
import { MobileNav } from "./mobile-nav";

const NAV_LINKS = [
  { href: "/uae/offers", key: "offers" },
  { href: "/#flyers", key: "flyers" },
  { href: "/#categories", key: "categories" },
  { href: "/#compare", key: "compare" },
  { href: "/stores", key: "stores" },
] as const;

export async function Header() {
  const t = await getTranslations("Nav");
  const tHero = await getTranslations("Hero");
  const locale = await getLocale();

  return (
    <header className="border-b border-border bg-background">
      <Container className="flex flex-col gap-3 py-3">
        <div className="flex items-center justify-between gap-3">
          <Logo ariaLabel={`SmartBasket UAE - ${t("home")}`} />

          <nav
            aria-label={t("menuTitle")}
            className="hidden items-center gap-0.5 lg:flex"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.key}
                href={link.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                {t(link.key)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <LanguageSwitcher />
            <CartButton />
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden h-10 lg:inline-flex"
            >
              <Link href="/login">{t("login")}</Link>
            </Button>
            <Button asChild size="sm" className="hidden h-10 lg:inline-flex">
              <Link href="/register">{t("register")}</Link>
            </Button>
            <MobileNav />
          </div>
        </div>

        <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-center">
          <SearchBar
            action={`/${locale}/search`}
            id="site-search"
            label={tHero("searchLabel")}
            placeholder={tHero("searchPlaceholder")}
            buttonLabel={tHero("searchButton")}
            className="min-w-0"
          />
          <LocationSelector className="md:w-52" />
        </div>
      </Container>
    </header>
  );
}
