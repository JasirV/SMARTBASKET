import type { LucideIcon } from "lucide-react";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface ProductCardCartProps {
  productId: string;
  nameEn: string;
  nameAr: string;
  addLabel: string;
  addedLabel: string;
  addAriaLabel: string;
}

interface ProductCardProps {
  name: string;
  brand?: string;
  unit: string;
  price: string;
  regularPrice?: string;
  discountLabel?: string;
  note?: string;
  supermarketName?: string;
  sampleLabel: string;
  icon: LucideIcon;
  cart?: ProductCardCartProps;
  className?: string;
}

/** Product card for offers, cheapest picks, and grocery lists. */
export function ProductCard({
  name,
  brand,
  unit,
  price,
  regularPrice,
  discountLabel,
  note,
  supermarketName,
  sampleLabel,
  icon: Icon,
  cart,
  className,
}: ProductCardProps) {
  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 bg-muted/60 p-4">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-lg border border-border bg-surface text-primary"
        >
          <Icon className="size-6" />
        </span>
        <div className="flex flex-col items-end gap-1">
          <Badge variant="outline" className="bg-surface">
            {sampleLabel}
          </Badge>
          {discountLabel ? (
            <Badge variant="default">{discountLabel}</Badge>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        {supermarketName ? (
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {supermarketName}
          </p>
        ) : null}
        {brand ? (
          <p className="text-xs text-muted-foreground">{brand}</p>
        ) : null}
        <h3 className="text-base leading-snug font-semibold text-foreground">
          {name}
        </h3>
        <p className="text-sm text-muted-foreground">{unit}</p>

        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-bold text-primary">{price}</span>
          {regularPrice ? (
            <span className="text-sm text-muted-foreground line-through">
              {regularPrice}
            </span>
          ) : null}
        </div>
        {note ? (
          <p className="text-xs font-medium text-secondary-foreground">
            {note}
          </p>
        ) : null}

        {cart ? (
          <div className="mt-auto pt-4">
            <AddToCartButton
              productId={cart.productId}
              nameEn={cart.nameEn}
              nameAr={cart.nameAr}
              addLabel={cart.addLabel}
              addedLabel={cart.addedLabel}
              addAriaLabel={cart.addAriaLabel}
              className="w-full"
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}
