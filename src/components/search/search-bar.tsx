import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchBarProps {
  /** Form target, for example /en/search. */
  action: string;
  /** Accessible label for the input. */
  label: string;
  placeholder: string;
  buttonLabel: string;
  id: string;
  name?: string;
  defaultValue?: string;
  size?: "md" | "lg";
  className?: string;
}

/**
 * Reusable GET search form. Works without client JavaScript and sends the
 * query to the localized search page.
 */
export function SearchBar({
  action,
  label,
  placeholder,
  buttonLabel,
  id,
  name = "q",
  defaultValue,
  size = "md",
  className,
}: SearchBarProps) {
  const tall = size === "lg";

  return (
    <form
      action={action}
      method="get"
      role="search"
      className={cn("flex w-full items-center gap-2", className)}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id={id}
          name={name}
          type="search"
          placeholder={placeholder}
          defaultValue={defaultValue}
          autoComplete="off"
          className={cn(
            "bg-surface ps-9",
            tall ? "h-12 text-base" : "h-11 text-sm",
          )}
        />
      </div>
      <Button
        type="submit"
        size={tall ? "lg" : "default"}
        className={cn("shrink-0", tall && "h-12")}
      >
        <Search aria-hidden="true" className="size-4" />
        <span>{buttonLabel}</span>
      </Button>
    </form>
  );
}
