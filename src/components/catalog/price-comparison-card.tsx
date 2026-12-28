import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface PriceComparisonEntry {
  supermarketName: string;
  price: string;
  isLowest: boolean;
}

interface PriceComparisonCardProps {
  name: string;
  unit: string;
  entries: PriceComparisonEntry[];
  icon: LucideIcon;
  lowestLabel: string;
  spreadLabel: string;
  sampleLabel: string;
  className?: string;
}

/** Price comparison card across sample supermarkets. */
export function PriceComparisonCard({
  name,
  unit,
  entries,
  icon: Icon,
  lowestLabel,
  spreadLabel,
  sampleLabel,
  className,
}: PriceComparisonCardProps) {
  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-xl border border-border bg-card p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
          >
            <Icon className="size-5" />
          </span>
          <div>
            <h3 className="text-base leading-snug font-semibold text-foreground">
              {name}
            </h3>
            <p className="text-sm text-muted-foreground">{unit}</p>
          </div>
        </div>
        <Badge variant="outline">{sampleLabel}</Badge>
      </div>

      <ul className="mt-4 flex flex-col divide-y divide-border border-t border-border">
        {entries.map((entry) => (
          <li
            key={entry.supermarketName}
            className="flex items-center justify-between gap-3 py-3"
          >
            <span className="min-w-0 text-sm text-foreground">
              {entry.supermarketName}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {entry.isLowest ? (
                <Badge variant="secondary">{lowestLabel}</Badge>
              ) : null}
              <span
                className={cn(
                  "text-sm font-semibold",
                  entry.isLowest ? "text-primary" : "text-foreground",
                )}
              >
                {entry.price}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-muted-foreground">{spreadLabel}</p>
    </article>
  );
}
