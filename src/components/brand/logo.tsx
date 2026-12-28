import { ShoppingBasket } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  ariaLabel?: string;
}

export function Logo({ className, ariaLabel = "SmartBasket UAE home" }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="inline-flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"
      >
        <ShoppingBasket className="size-5" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-base font-bold tracking-tight text-foreground">
          SmartBasket
        </span>
        <span className="text-[11px] font-semibold tracking-[0.18em] text-primary uppercase">
          UAE
        </span>
      </span>
    </Link>
  );
}
