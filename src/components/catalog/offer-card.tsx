import type { LucideIcon } from "lucide-react";
import { Clock } from "lucide-react";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import type { ProductCardCartProps } from "@/components/catalog/product-card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface OfferCardProps {
  name: string;
  unit: string;
  supermarketName: string;
  price: string;
  regularPrice: string;
  discountLabel: string;
  validLabel: string;
  sampleLabel: string;
  icon: LucideIcon;
  cart?: ProductCardCartProps;
  className?: string;
}

/** Supermarket offer card with sample price and discount. */
export function OfferCard({
  name,
  unit,
  supermarketName,
  price,
  regularPrice,
  discountLabel,
  validLabel,
  sampleLabel,
  icon: Icon,
  cart,
  className,
}: OfferCardProps) {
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
          className="inline-flex size-11 items-center justify-center rounded-lg bg-muted text-primary"
        >
          <Icon className="size-5" />
        </span>
        <div className="flex flex-col items-end gap-1">
          <Badge variant="default">{discountLabel}</Badge>
          <Badge variant="outline">{sampleLabel}</Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {supermarketName}
        </p>
        <h3 className="text-base leading-snug font-semibold text-foreground">
          {name}
        </h3>
        <p className="text-sm text-muted-foreground">{unit}</p>

        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="text-xl font-bold text-primary">{price}</span>
          <span className="text-sm text-muted-foreground line-through">
            {regularPrice}
          </span>
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock aria-hidden="true" className="size-3.5 shrink-0" />
        <span>{validLabel}</span>
      </p>

      {cart ? (
        <AddToCartButton
          productId={cart.productId}
          nameEn={cart.nameEn}
          nameAr={cart.nameAr}
          addLabel={cart.addLabel}
          addedLabel={cart.addedLabel}
          addAriaLabel={cart.addAriaLabel}
          className="w-full"
        />
      ) : null}
    </article>
  );
}
