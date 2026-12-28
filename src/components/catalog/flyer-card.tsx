import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface FlyerCardProps {
  title: string;
  supermarketName: string;
  supermarketInitials: string;
  pagesLabel: string;
  validLabel: string;
  sampleLabel: string;
  className?: string;
}

/** Flyer preview card with a stylised cover (no external images). */
export function FlyerCard({
  title,
  supermarketName,
  supermarketInitials,
  pagesLabel,
  validLabel,
  sampleLabel,
  className,
}: FlyerCardProps) {
  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card",
        className,
      )}
    >
      <div className="relative flex aspect-[4/3] items-center justify-center border-b border-border bg-secondary/70">
        <div
          aria-hidden="true"
          className="flex h-28 w-24 flex-col justify-between rounded-lg border border-border bg-surface p-3"
        >
          <span className="text-sm font-bold text-primary">
            {supermarketInitials}
          </span>
          <FileText className="size-10 self-center text-primary/70" />
          <div className="flex flex-col gap-1">
            <span className="h-1.5 w-full rounded bg-muted" />
            <span className="h-1.5 w-2/3 rounded bg-muted" />
          </div>
        </div>
        <Badge
          variant="outline"
          className="absolute start-3 top-3 bg-surface text-[11px]"
        >
          {sampleLabel}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {supermarketName}
        </p>
        <h3 className="text-base leading-snug font-semibold text-foreground">
          {title}
        </h3>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-muted-foreground">
          <span>{pagesLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{validLabel}</span>
        </div>
      </div>
    </article>
  );
}
