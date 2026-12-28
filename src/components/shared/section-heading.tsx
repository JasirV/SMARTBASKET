import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  badge?: string;
  action?: ReactNode;
  className?: string;
}

/** Shared heading block for homepage sections. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  badge,
  action,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          {eyebrow}
        </p>
        <h2 className="mt-2 text-2xl leading-tight font-bold text-foreground sm:text-3xl">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-2 text-base text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {badge ? <Badge variant="outline">{badge}</Badge> : null}
        {action}
      </div>
    </div>
  );
}
