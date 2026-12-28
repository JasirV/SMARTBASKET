import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/brand/logo";
import { Separator } from "@/components/ui/separator";
import { Link } from "@/i18n/navigation";
import { Container } from "./container";

const EXPLORE_LINKS = [
  { href: "/uae/offers", key: "offers" },
  { href: "/#flyers", key: "flyers" },
  { href: "/#categories", key: "categories" },
  { href: "/#compare", key: "compare" },
  { href: "/#cities", key: "cities" },
  { href: "/uae", key: "uaeDirectory" },
  { href: "/stores", key: "stores" },
] as const;

const linkClass =
  "rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none";

export function Footer() {
  const t = useTranslations("Footer");
  const nav = useTranslations("Nav");

  return (
    <footer className="border-t border-border bg-muted/40">
      <Container className="flex flex-col gap-8 py-10 sm:py-12">
        <div className="grid gap-8 md:grid-cols-[1.5fr_1fr_1fr]">
          <div className="flex max-w-sm flex-col gap-3">
            <Logo ariaLabel={`SmartBasket UAE - ${nav("home")}`} />
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("tagline")}
            </p>
            <p className="flex items-start gap-2 rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed text-muted-foreground">
              <Info
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary"
              />
              <span>{t("note")}</span>
            </p>
          </div>

          <nav aria-label={t("exploreTitle")} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-wide text-foreground uppercase">
              {t("exploreTitle")}
            </h2>
            <ul className="flex flex-col gap-2">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.key}>
                  <Link href={link.href} className={linkClass}>
                    {t(link.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("accountTitle")} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-wide text-foreground uppercase">
              {t("accountTitle")}
            </h2>
            <ul className="flex flex-col gap-2">
              <li>
                <Link href="/login" className={linkClass}>
                  {t("login")}
                </Link>
              </li>
              <li>
                <Link href="/register" className={linkClass}>
                  {t("register")}
                </Link>
              </li>
              <li>
                <Link href="/admin" className={linkClass}>
                  {t("admin")}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold text-foreground">
            {t("sampleTitle")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t("sampleBody")}
          </p>
        </div>

        <Separator />
        <p className="text-xs text-muted-foreground">{t("rights")}</p>
      </Container>
    </footer>
  );
}
