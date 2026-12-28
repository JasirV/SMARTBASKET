"use client";

import {
  BarChart3,
  BadgePercent,
  Building2,
  FolderTree,
  History,
  KeyRound,
  LayoutDashboard,
  Map,
  Package,
  ScrollText,
  Search,
  Settings,
  Shield,
  Store,
  Tag,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link, usePathname } from "@/i18n/navigation";
import type { AdminNavKey } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

const icons: Record<AdminNavKey, LucideIcon> = {
  overview: LayoutDashboard,
  users: Users,
  reports: BarChart3,
  imports: Upload,
  audit: ScrollText,
  supermarkets: Store,
  branches: Building2,
  categories: FolderTree,
  products: Package,
  flyers: Tag,
  offers: BadgePercent,
  price_history: History,
  indoor_maps: Map,
  roles: Shield,
  permissions: KeyRound,
  seo: Search,
  settings: Settings,
};

export interface AdminNavItem {
  key: AdminNavKey;
  /** Missing href means the module is planned but not built yet. */
  href?: string;
}

/**
 * Role-based navigation. The server builds the item list from the signed-in
 * user's database permissions, so unauthorized items are never sent.
 */
export function AdminNav({
  items,
  className,
}: {
  items: AdminNavItem[];
  className?: string;
}) {
  const t = useTranslations("Admin.nav");
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className={cn("flex flex-col gap-1", className)}>
      {items.map(({ key, href }) => {
        const Icon = icons[key];

        if (!href) {
          return (
            <span
              key={key}
              aria-disabled="true"
              className="flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground/80"
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="size-4" aria-hidden="true" />
                {t(key)}
              </span>
              <Badge variant="outline" className="px-2 py-0.5 text-[10px] font-normal">
                {t("soon")}
              </Badge>
            </span>
          );
        }

        const active =
          href === "/admin"
            ? pathname === "/admin"
            : pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}
