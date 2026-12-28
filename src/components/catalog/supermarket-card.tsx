import { Store, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SupermarketCardProps {
  name: string;
  initials: string;
  branchesLabel: string;
  offersLabel: string;
  sampleLabel: string;
  className?: string;
}

/** Supermarket summary card with sample branch and offer counts. */
export function SupermarketCard({
  name,
  initials,
  branchesLabel,
  offersLabel,
  sampleLabel,
  className,
}: SupermarketCardProps) {
  return (
    <article
      className={cn(
        "flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-4",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-lg bg-secondary text-sm font-bold text-secondary-foreground"
        >
          {initials}
        </span>
        <Badge variant="outline">{sampleLabel}</Badge>
      </div>
      <h3 className="text-base leading-snug font-semibold text-foreground">
        {name}
      </h3>
      <ul className="mt-auto flex flex-col gap-1.5 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <Store aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span>{branchesLabel}</span>
        </li>
        <li className="flex items-center gap-2">
          <Tag aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span>{offersLabel}</span>
        </li>
      </ul>
    </article>
  );
}
