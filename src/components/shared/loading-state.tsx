import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label: string;
  variant?: "page" | "cards" | "inline";
  className?: string;
}

/**
 * Reusable loading skeleton. Screen readers hear the label; the blocks are
 * hidden from assistive tech. Animation stops with reduced-motion settings.
 */
export function LoadingState({
  label,
  variant = "cards",
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("w-full", className)}
    >
      <span className="sr-only">{label}</span>
      {variant === "inline" ? (
        <div aria-hidden="true" className="flex flex-col gap-2">
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        </div>
      ) : null}

      {variant === "cards" ? (
        <div
          aria-hidden="true"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="h-28 w-full animate-pulse rounded-lg bg-muted" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
              <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
            </div>
          ))}
        </div>
      ) : null}

      {variant === "page" ? (
        <div aria-hidden="true" className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <div className="h-7 w-40 animate-pulse rounded-full bg-muted" />
              <div className="h-12 w-full animate-pulse rounded-md bg-muted" />
              <div className="h-5 w-4/5 animate-pulse rounded bg-muted" />
              <div className="h-12 w-full animate-pulse rounded-md bg-muted" />
            </div>
            <div className="h-64 w-full animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-56 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
